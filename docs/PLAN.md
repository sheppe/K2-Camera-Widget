# K2 Camera Widget — Master Implementation Plan

**Status (2026-12-24):** Implemented and shipped as v0.1.0. This document is
retained as the historical build record; see [README.md](../README.md) for
current usage and [docs/compat-matrix.md](compat-matrix.md) for validation
results.

> **For Hermes:** Use subagent-driven-development skill to implement this plan phase-by-phase.

**Goal:** A KDE Plasma 6 desktop widget (Plasmoid) that shows a live H.264 view of a Creality K2-series printer camera, with an on/off toggle that fully disconnects from the camera when off. The feed must be **stall-proof**: if the stream freezes or drops, the widget detects it and recovers automatically — Creality Print's regular lock-ups are a known failure mode this project exists to avoid.

**Architecture:** A thin QML Plasmoid embeds a `QtWebEngineView` (Chromium) loading a single-file vanilla-JS viewer. The viewer speaks the printer's proprietary WebRTC signalling on the LAN. Protocol logic lives in dependency-free ES modules, unit-tested in Node, reusable in any browser. QML ↔ viewer communicate via QWebChannel; settings persist via KConfig.

**Tech Stack:** QML (Plasma 6 Plasmoid API), QtWebEngine (Chromium WebRTC + H.264), vanilla JS ES modules (no build step), Node ≥ 20 `node:test`, `kpackagetool6`, GitHub Actions, GPL-2.0-or-later license.

---

## How to use this plan (hand-off mechanics)

`docs/spec/` contains seven phase documents, **01 through 07**. Each is a self-contained build order for an implementer with **zero context**: complete file contents, exact commands, expected outputs, and a Definition of Done. Hand the implementer **one phase at a time**, in order, and verify its DoD before handing over the next phase. Do not hand out the whole folder at once.

### Global rules for the implementer (repeat in every hand-off)

1. The repo root is `~/projects/K2-Camera-Widget`. All paths below are relative to it.
2. Create files with **exactly** the contents given. Do not rename, move, reformat, or "improve" them. Do not add files that are not listed.
3. Run every verification command exactly as written and compare the output with **Expected**. On any mismatch: **stop and report** — do not improvise, do not proceed.
4. Never modify files created in an earlier phase unless the current spec explicitly says so.
5. Commit at the end of each phase with the exact commit message the spec gives.
6. If a command is missing (`node`, `chromium`, `qmllint`, `kpackagetool6`, `python3`), install it first on Arch with `sudo pacman -S --needed nodejs chromium qt6-declarative kpackage python3` and report what was installed.

### Phase index

| Phase | Doc | Delivers | DoD signal |
|---|---|---|---|
| 01 | `docs/spec/01-repo.md` | git repo, first commit | clean `git status`, commit exists |
| 02 | `docs/spec/02-protocol-layer.md` | `signalling.mjs`, `telemetry.mjs` + unit tests | `node --test tests/` all green |
| 03 | `docs/spec/03-viewer.md` | standalone viewer with anti-freeze client | live video in browser; stall drill recovers |
| 04 | `docs/spec/04-plasmoid-skeleton.md` | installable empty widget | appears in Add Widgets, snaps/resizes |
| 05 | `docs/spec/05-bridge-settings.md` | video in widget, QML toggle, settings | toggle on/off disconnects/reconnects |
| 06 | `docs/spec/06-firmware-compat.md` | token-era + legacy paths, compat matrix | both firmware modes verified on printer |
| 07 | `docs/spec/07-robustness-release.md` | soak tests, CI, packaging, release | CI green, v0.1.0 released |

---

## Feed reliability requirements (the anti-freeze contract)

Creality Print's camera is widely reported to lock up mid-print (frozen frame or "reconnecting" forever — Creality forum threads: K2+ camera stopped working, camera freezes over WiFi, firmware 1.1.5.5 streams dying after minutes/hours). Root causes vary (firmware regressions, WiFi blips, the payload-type quirk showing "connected but zero frames"), so the widget defends in layers. These are **hard requirements** encoded in `client.mjs` during phase 03:

- **R1 — Frame-freshness watchdog.** Every connected session tracks the age of the last decoded frame (`requestVideoFrameCallback`) and the inbound byte rate (`getStats`). No new frame for 5 s while live → declare stall → teardown → reconnect. This catches the "frozen but connected" failure that Creality Print never recovers from.
- **R2 — Connection-state watchdog.** `connectionState` reaching `failed`/`disconnected` while active → teardown → reconnect.
- **R3 — Fresh session per connect.** Every (re)connect creates a brand-new `RTCPeerConnection` and, on token-era firmware, requests a **fresh video token**. Wedged sessions are never renegotiated.
- **R4 — Backoff with jitter.** Reconnects wait 1 s → 2 s → 4 s … capped at 30 s, ±25 % jitter, reset after 30 s of healthy frames. No reconnect storms.
- **R5 — Pre-media failure cap (the wedge).** Three consecutive attempts where the printer ANSWERS but never delivers a frame (the negotiated-but-no-media wedge) → terminal error state with actionable text ("try Connection mode = Token"). Unreachable printers are different: connectivity failures show an `offline` state and keep retrying on capped backoff — the widget self-heals when the printer returns.
- **R6 — One session at a time.** A new connect tears down the previous session first (attempt-counter guards cancel stale async work).
- **R7 — OFF means fully off.** Toggle off: peer connection closed, token socket closed, watchdogs stopped, video released. The printer-side service logs "Disconnect with browser... Stop streaming" when done correctly.
- **R8 — Observability.** The viewer status line shows state, byte rate, reconnect count, and last-frame age — so any future firmware curveball is diagnosable instead of mysterious.

**Acceptance tests** (phase 07): 10-minute soak with zero stalls; forced-stall drill (blocking the printer's UDP mid-stream) recovers to live within ~10 s; toggle-off leaves no open connections.

---

## Protocol summary (full detail in `docs/protocol.md`)

- Camera is WebRTC-only, H.264, on the LAN. No MJPEG/RTSP/JPEG.
- **Legacy signalling:** POST `http://<ip>:8000/call/webrtc_local`, body = base64(JSON `{"type":"offer","sdp":...}`).
- **Token era (~Nov 2026+):** open `ws://<ip>:9999`, send `{"method":"get","params":{"getToken":1}}`; telemetry messages carry `features` (incl. `videoInfo.videoEncryption`) and one carries `videoToken`. POST the offer with a `token` field to `http://<ip>/call/webrtc_local` (port 80 — community-verified); `https://<ip>:<videoPort|443>/call/webrtc_local` is the fallback. `http://<ip>/info` reports `videoPort`/`wssPort`/firmware `version`.
- **Offer shaping the client must do:** `sendrecv` video transceiver, `setCodecPreferences(H264)`, offer reduced to a single dynamic (96–127) H.264 payload with trailing shared attributes preserved, and mDNS `.local` candidate addresses replaced by `192.0.2.1` (reserved TEST-NET-1 — the firmware only needs a numeric string; ICE finds the real LAN route).
- **Confirmed models:** K2, K2 Plus, K2 Pro (same protocol); K1C shares the quirk family. K2 SE unconfirmed.
- **Licensing note:** the reference implementation (geckotdf/Creality-K2-Camera-Fix) has **no license file** (verified). Protocol facts were extracted by reading it; **all code in this repo is original** — do not copy from that repository.

## File map

```
~/projects/K2-Camera-Widget/
├── README.md  LICENSE  .gitignore
├── docs/
│   ├── PLAN.md                  This document
│   ├── protocol.md              Protocol reference + sources
│   ├── compat-matrix.md         Real-printer test results (phase 06)
│   └── spec/01…07-*.md          Hand-off build orders
├── src/
│   ├── viewer/                  Dev form: viewer.html + app.mjs + client.mjs
│   │                            + signalling.mjs + telemetry.mjs
│   └── plasmoid/                KPackage: metadata.json, contents/ui/main.qml
│                                + viewer.html (single-file build via sync-viewer.sh),
│                                contents/config/config.qml + configGeneral.qml
├── tests/signalling.test.mjs    Node unit tests (no dependencies)
├── scripts/install.sh           kpackagetool6 install/upgrade
├── scripts/sync-viewer.sh       Inline viewer modules into the packaged HTML
└── .github/workflows/ci.yml     node --test + qmllint + package check
```

## Design decisions (already made — do not revisit)

1. **Chromium (QtWebEngine) for WebRTC** — the SDP/RTP quirks are tolerated by browsers but stall native stacks; it is the engine Creality's own UI uses.
2. **Viewer as standalone HTML/JS** — testable in any browser without the widget; reusable by Fluidd/Orca users.
3. **Plasmoid** — native add/snap/resize/edit-mode behavior for free.
4. **LAN-only, no cloud** — no Creality account, nothing installed on the printer.

## Risks and open questions

| # | Risk | Impact | Mitigation |
|---|---|---|---|
| 1 | QtWebEngine-in-Plasmoid rendering issues on Wayland (known Plasma 6.x regressions) | Showstopper | Phase 04 tests on this machine (kwin_wayland) before phase 05 investment. Plan B: Plasmoid spawns go2rtc + QML MediaPlayer (not built unless needed). |
| 2 | Token-era endpoint changes in future firmware | Feed breaks | Protocol layer isolated in `signalling.mjs`/`telemetry.mjs`; feature-flag driven; status line exposes diagnostics. |
| 3 | Reference implementation is unlicensed | Legal | Clean-room: original code from documented protocol facts only. |
| 4 | QtWebEngine H.264 varies by distro build | Codec errors for some users | Runtime `getCapabilities` check with clear error message; documented in FAQ. |
| 5 | LAN-only (host candidates) | No remote viewing | Explicit non-goal; VPN/Tailscale still works (L3 reachable). |
| 6 | K2 SE behavior unknown | Untested model | Documented as untested; field reports welcome. |
