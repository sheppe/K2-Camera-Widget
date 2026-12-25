# Other printers on the Creality WebRTC camera stack

Date: 2026-12-25
Scope: K2 Camera Widget (main), protocol reference `docs/protocol.md` and
`docs/compat-matrix.md` (not modified). All sources public; access date for every
link below is **2026-12-25** unless noted. Evidence strength is labelled where it
matters: **official** (Creality product/support/wiki), **primary community**
(code, issue with logs/packet captures, reverse-engineering notes), or
**secondary** (reviews, resellers, aggregator sites).

## Executive answer

The camera stack is **not K2-only**: the same non-standard WebRTC exchange
(`POST /call/webrtc_local`, base64 JSON SDP, H.264) is reported working on the
K1, K1 Max, K1C (classic on firmware 1.3.5.22+, and the K1C 2025 hardware
revision), K1 SE with the optional camera, Creality Hi, Ender-3 V4 and the
SPARKX i7 rebrand; the 2026 Ender-3 V3 Neo, SPARKX i8 and K3 ship built-in
cameras on the same Creality OS lineage but have no public capture yet. The K2
SE has **no built-in camera** (optional K1 AI camera + cable), and the older
Ender-3 V3 / V3 KE / V3 Plus / V3 SE / Ender-5 Max / CR-10 SE / Ender-3 V3 Mega
only support optional MJPEG Nebula cameras, not this stack. The widget's
**Auto** flow already degrades to the legacy `:8000` endpoint when the port-9999
token session is absent, so the confirmed group should work unchanged via
**Legacy** or **Auto**; only the K2 Pro and some K1C 1.3.5.22 units are known to
advertise the token flag so far.

## Model table

Verdict values follow the brief: `confirmed protocol` = the same signalling
endpoint and exchange are documented/working in public evidence (not necessarily
tested with this widget); `likely works` = same OS/firmware family and camera
pipeline, but no endpoint report yet; `needs adaptation` = different protocol;
`no camera` = no built-in camera; `unknown` = insufficient evidence.

### Creality lineup (2024–2026) and sub-brand

| Model | Built-in camera? | Protocol verdict | Evidence (link) | Widget flow & notes |
|---|---|---|---|---|
| K2 (base), K2 Plus, K2 Pro | Yes (720p; K2 Plus 1080p) | **confirmed protocol** (already in compat matrix; K2 Pro validated on F012 fw 1.0.0) | go2rtc #1600; kkazakov plugin (K2 Pro fw `v1.1.260206`); skilly00 (K2 Plus fw `V1.1.4.11`); ha_creality_ws #144 (K2 Pro token flag, Dec 2026); sw3defy changelog (K2 Plus fw 1.1.8.0 + go2rtc 1.9.15) | Auto/Token/Legacy. K2 Pro F012 on late-2026 firmware advertises `videoInfo.videoEncryption` and needs Token; K2 base 1.1.6.7 is reported working through the browser/legacy path, and K2 Plus 1.1.8.0 works with go2rtc's Creality camera support. |
| K1C 2025 (new hardware revision, firmware branch `1.0.0.x` / `1.1.0.x`) | Yes | **confirmed protocol** | go2rtc #2024 (fw `V1.0.0.22.20250711S`); go2rtc PR #2670 (fw `K1C_V1.1.0.27`); ha_creality_ws #46 (fw `V1.1.0.26.20251029S`); Creality forum K1C 2025 notes | Legacy or Auto (no token flag reported on these builds). Browser/Chromium receives video; go2rtc's pion client needs the still-open PR #2670 because the answer declares PT 96/0 while the stream uses an undeclared PT. Widget offer shaping is untested on this model. |
| K1C classic on firmware 1.3.5.22 | Yes | **confirmed protocol** | Creality forum (K1C 1.3.5.22 note: "Optimize video stream transmission security"); ha_creality_ws #46 (bbtoff, 2026-11-02: `webrtcSupport:1`, `videoInfo.videoEncryption`; maintainer replies same model+fw works via go2rtc) | Auto (token) or Legacy. Mixed reports: one user got no video in any HA mode, maintainer's same model+firmware works with go2rtc WebRTC. Try Auto first, then Legacy; this is the most likely place the new token flag can bite. |
| K1 (non-Max) on firmware 1.3.5.22 | Yes | **confirmed protocol** | OrcaSlicer #14952 (vb7445, 2026-11-15: MJPEG `:8080` gone, WebRTC on `:8000`, working browser viewer incl. OrcaSlicer plugin); Creality forum K1 camera thread (support: "optimized the camera secure stream mechanism") | Legacy/Auto. The viewer that works uses exactly what this widget already does: `sendrecv`, single H.264 codec, numeric replacement for `.local` candidates. Printer allows **one viewer at a time** — close Creality Print / phone app first. |
| K1 Max on firmware 1.3.5.22 | Yes | **confirmed protocol** | ha_creality_ws #134 (go2rtc 1.9.14 pulls 1280×720 @ 15 fps); OrcaSlicer #14952; go2rtc #2398 (restream timestamp bug only) | Legacy/Auto; no token flag reported on this model yet. Same one-viewer/close-other-clients caveat. Not affected by the go2rtc timestamp bug unless restreaming. |
| K1 family on firmware **< 1.3.5.22** (K1, K1C classic, K1 Max, K1 SE with camera) | Yes (K1 SE optional) | **needs adaptation** (MJPEG only) | OrcaSlicer #14952 (Art-Porto: firmware moved K1 to K2 setup); PrintGuard docs ("K1 older than 1.3.5.22 … MJPEG on 8080"); Creality Helper Script camera URLs | Not supported as-is. Camera is `http://<ip>:8080/?action=stream` (or `/webcam/` on 4408/4409). Updating to 1.3.5.22+ moves these models onto the WebRTC stack. |
| K1 SE (camera is an optional accessory) | Optional | **likely works** (camera fitted + fw 1.3.5.22+) | Creality forum "After firmware update, K1 SE stops stream to Home Assistant" + K1C 1.3.5.22 solution thread (`cam_app` + `webrtc_local` running; `input_memfd.so` workaround); ha_creality_ws README (K1 SE optional MJPEG camera) | Legacy/Auto. Without the camera there is nothing to stream. No direct browser-viewer report yet; pipeline evidence is indirect. |
| Creality Hi (Hi Combo) | Yes (1280×720 @ 15 fps) | **confirmed protocol** | teardownlab/creality-hi-camera-notes (SSH: `/usr/bin/cam_app` → `/usr/bin/webrtc_local` on `:8000`, fw `1.1.0.72`); DnG-Crafts/K2-Camera #13 (K2 viewer works on Hi); ha_creality_ws #60 (F018, WebRTC works); mobileraker #452 (answer SDP PT 96/104, duplicate `fmtp:104` + `x-google` line) | Legacy/Auto (no token flag reported). Caveats: go2rtc's 2025 test was glitchy over UDP (browser page worked); an unclosed WebRTC session can **lock the Hi camera until reboot** (catmargiela/creality-printer-monitor). |
| Ender-3 V4 | Yes (720p, privacy cover) | **confirmed protocol** (single community report) | DnG-Crafts/K2-Camera #13 (2026-05-30: works on Ender 3 V4, SparkX i7, Creality Hi); Creality wiki "Replace Ender-3 V4 Camera Assembly"; Creality support fw `V1.1.0.57` (2026-03-11) | Legacy/Auto; endpoint `:8000/call/webrtc_local`, same base64-JSON exchange. Token flag unknown. Only one reporter; owner test wanted. |
| Ender-3 V3 Neo (Oct 2026) | Yes (standard, time-lapse) | **likely works** (inference) | Creality Wiki FAQ ("comes standard with a camera"); Creality support page (time-lapse, LAN/cloud); firmware `V1.1.0.33` → `V1.1.1.38` (Oct–Nov 2026, secondary); same `1.1.x` Creality OS series as K2/Hi/Ender-3 V4/SPARKX i7 | Auto/Legacy expected; **no public endpoint capture yet** — treat as untested. |
| SPARKX i7 | Yes (720p, AI) | **confirmed protocol** (endpoint/legacy flow; one contradictory integration report) | mobileraker #452 (2026-12-18: fw `1.1.5.10`, go2rtc received H.264 from `:8000`, Safari plays `:8000`); DnG-Crafts/K2-Camera #13 (works on SparkX i7); jingjoks/ha-creality-sparkx (F022, fw `1.1.5.8`: `/info` on port 80, `WS /ws` on port 80, Moonraker 7125, `POST :8000/call/webrtc_local`; reports its own browser offer was reset) | Use **Legacy** first: this printer's telemetry WS is on port 80 `/ws`, not 9999, so Auto waits 2.5 s for the token socket then falls back to legacy anyway. Offer shaping (single H.264 + numeric candidates) is likely what the firmware needs; owner test wanted. |
| SPARKX i8 (announced Aug–Sept 2026) | Yes (720p up to 30 fps, AI) | **unknown** | Creality support page; store page ("Camera 720p, up to 30 fps, auxiliary light"); launch still "coming soon" as of late Nov 2026 (secondary lineup review) | No units/community protocol reports. Same sub-brand and Creality OS as i7 → plausibly same stack; unverified. |
| K3 (launched Oct–Nov 2026) | Yes (720p AI with light) | **unknown** | Creality support page (fw `V4.0.3.1.25`, 2026-10-25; AI camera monitoring); SimplyPrint K3 (Klipper, root access); 3DBite review (Fluidd on port 4408) | New firmware line (`4.0.x`) and K2-like hardware. No public camera endpoint capture; plausibly same `cam_app`/`webrtc_local` stack but untested. |
| K2 SE (Mar 2026) | **No** — optional K1 AI camera + extension cable (cable not included) | **no camera** (built-in); optional add-on protocol unconfirmed | Creality support page (`V2.3.6.43`); Creality forum "K2SE Camera?" (owners: no camera, no cable; J10 connector; K1 AI camera + P/N 3103110566); SimplyPrint ("Built-in camera: No"); HelixScreen (K2 SE is a **K1-family MIPS board** on `2.3.6.x` firmware, not K2 hardware) | Out of scope without a camera. It is not a K2-series board/firmware, so do not assume the K2 stack even with the add-on camera; no public capture of the add-on camera's stream. |
| Ender-3 V3 / V3 KE / V3 SE / V3 Plus | **No** (optional Nebula USB camera) | **no camera** (built-in); add-on camera is MJPEG, not WebRTC | ha_creality_ws README (optional MJPEG camera); PrintGuard docs; OrcaSlicer #14952 (Ender-3 V3 fw 1.2.3.8 still `mjpg_streamer` on 8080) | Widget not applicable. Add-on camera serves `/webcam/?action=stream` / `:8080` MJPEG, a different protocol. |
| Ender-5 Max | **No** (optional 1080p Nebula camera) | **no camera** (built-in) | Creality product page ("Camera Optional"); Creality wiki Nebula installation guide (USB to screen port) | Widget not applicable; add-on camera is the older Klipper MJPEG path. |
| CR-10 SE | **No** (optional Nebula Camera NC01) | **no camera** (built-in) | Creality Cloud CR-10 SE page ("camera needs to purchase optional camera… USB access"); Tom's Hardware review | Widget not applicable; optional USB camera, older Creality OS. |
| Ender-3 V3 Mega (2026) | **No** (optional Nebula camera, printed bracket) | **no camera** (built-in) | Creality product page ("Remote live view requires the optional Creality Nebula Camera"); Creality wiki Nebula install guide | Widget not applicable. |
| Sermoon D3 Pro (2023) | Yes (built-in 1080p) | **unknown** — older platform, no evidence of this stack | Creality store specs ("webcam built-in"); SimplyPrint (Marlin, launched 2023) | Different generation (Marlin-era, 2023). No `/call/webrtc_local` report found; do not assume compatibility. |

### Rebranks / other brands

| Brand / model | Relationship | Verdict | Evidence | Notes |
|---|---|---|---|---|
| SPARKX i7, i8 | Creality sub-brand ("powered by Creality"), same firmware/OS | i7 **confirmed protocol**; i8 **unknown** | Tom's Hardware / FauxHammer reviews (branding); mobileraker #452; DnG-Crafts #13; jingjoks/ha-creality-sparkx | The only non-Creality-branded printers found running the stack. |
| Any other brand/ODM | — | **no evidence found** | GitHub code search for `call/webrtc_local` and `videoInfo.videoEncryption` returns only Creality-related projects (go2rtc, ha_creality_ws, farmchestra, K2-Camera, ha-creality-sparkx, creality-printer-monitor, Creality Print); CrealityOfficial/metartc is Creality's own WebRTC fork | Scoped negative: no public evidence of a non-Creality printer exposing `/call/webrtc_local`. Absence of reports is not proof no ODM exists. |

## Family/protocol analysis

Three camera generations exist across Creality OS printers; the model name is a
weaker predictor than the firmware generation and feature flags.

1. **MJPEG era (2023–2025).** K1, K1C classic, K1 Max, K1 SE (with camera),
   Ender-3 V3 family, Ender-5 Max, CR-10 SE and the optional Nebula cameras use
   `mjpg_streamer`/Klipper webcam endpoints (`:8080/?action=stream` or
   `/webcam/?action=stream` on 4408/4409). This is not the widget's protocol.
2. **WebRTC era (Dec 2024 onward).** The K2 (Dec 2024) introduced a separate
   camera app pair: `cam_app` captures H.264 (V4L2 → H.264), feeds AI/timelapse,
   and hands frames over a local socket to `webrtc_local`, which serves the
   stock page on `:8000` and the non-standard signalling endpoint
   `POST /call/webrtc_local` (base64-encoded JSON `{type,sdp}`,
   `Content-Type: plain/text`, non-trickle exchange, `setup:passive`, H.264
   only). The same binary pattern (`cam_app` + `webrtc_local`, OpenWrt 21.02,
   Linux 5.4.61) is confirmed on K2/K2 Pro/K2 Plus, Creality Hi (SSH evidence in
   teardownlab notes), K1/K1C/K1 Max/K1 SE on firmware 1.3.5.22 (Creality forum
   process lists; OrcaSlicer #14952) and the K1C 2025 branch (go2rtc #2024,
   PR #2670). Creality's Klipper source release includes the K2 and Hi trees;
   Creality also publishes a WebRTC library fork (`CrealityOfficial/metartc`).
   Firmware `1.1.x` is the common Creality OS camera line: K2 (`1.1.x`), Hi
   (`1.1.0.x`), Ender-3 V4 (`1.1.0.57`), Ender-3 V3 Neo (`1.1.x`), SPARKX i7
   (`1.1.5.x`). The K1 classic branch added WebRTC in `1.3.5.22` (Jul 2026);
   the K1C 2025 revision started on `1.0.0.x`/`1.1.0.x`; the K2 SE is a
   K1-family MIPS board on `2.3.6.x`; the K3 is a new `4.0.x` line.
3. **Token-era gating (Nov 2026 onward).** This is a **feature flag, not a
   model**: telemetry on `ws://<ip>:9999` advertises
   `features: ["videoInfo.videoEncryption"]`; the client requests a fresh
   temporary token (`{"method":"get","params":{"getToken":1}}`) and signals
   `http://<ip>/call/webrtc_local` (then `https://<ip>:<videoPort|443>`) with
   the token in the JSON. On token-enforced firmware, `:8000` answers `{}` or
   completes ICE and stalls at DTLS (ha_creality_ws #144, K2 Pro F012,
   2026-12-02; same flag reported on K1C classic 1.3.5.22 on 2026-11-02).
   `/info` already reported `videoPort: 443, wssPort: 443` on K2-family firmware
   in mid-2026 (Creality forum), so `videoPort` alone is not proof the token is
   enforced — read the feature flag. The widget's Auto mode already implements
   this exact flow and falls back to legacy when no token session is available.
   Note one model-specific difference: the SPARKX i7 exposes its telemetry
   WebSocket on port 80 (`/ws`, per jingjoks/ha-creality-sparkx, fw 1.1.5.8),
   not 9999, so Auto's token attempt times out after 2.5 s and falls back to
   legacy; Legacy mode skips that delay.
4. **Shared quirks that the widget already handles.** Duplicate `a=fmtp` lines
   (second overwrites `packetization-mode`; also seen on the Hi answer), an
   answer that declares PT 96/0 (or 96/104 on Hi) while media arrives on a third
   payload type from the offer (browsers tolerate it; pion/go2rtc needs
   PR #2670), `.local` mDNS candidates the firmware cannot parse, and passive
   TCP ICE candidates Chromium cannot use. The K1 1.3.5.22 working viewer
   independently arrived at the same three offer fixes (`sendrecv`, single
   H.264 codec, numeric candidate address) that `docs/protocol.md` records.
5. **Viewer limits.** `webrtc_local` allows a small number of concurrent viewers
   (K2: 2 per grant0013/K2-OpenKlipper measurements; K1 1.3.5.22: one per
   vb7445; Hi: an unclean session can lock the camera until reboot per
   catmargiela). This is the same class of failure the widget's watchdog and
   reconnect logic exists to survive, but "close Creality Print and phone app
   before testing" is the first diagnostic step.

## How an owner can test safely

No root, no firmware change, no install on the printer is required. Use an
example address `192.168.1.50` below.

1. **Record the identity.** On the printer screen/help, note model + firmware.
   From a PC on the same LAN:
   `curl -s http://192.168.1.50/info`
   Expected (K2 family, Ender-3 V4, SPARKX i7): JSON with `model`, `version`,
   `videoPort`, `wssPort` (some models return only `mac`, `model`, `version`,
   `serial` or no `/info` at all; a 404/empty is itself a useful data point).
   Do not post the serial number or MAC.
2. **Check which port is live.** `curl -s -o /dev/null -w '%{http_code}\n'
   http://192.168.1.50:8000/` should answer if the WebRTC service is up;
   `curl -s -o /dev/null -w '%{http_code}\n'
   'http://192.168.1.50:8080/?action=stream'` answering 200 suggests the old
   MJPEG stack (not this widget's protocol). On firmware 1.3.5.22+ the 8080
   stream is gone and nginx may still return 502 for `/webcam/`.
3. **Clear other viewers.** Close Creality Print, Creality Cloud/phone app and
   stale browser tabs (single/limited viewer limit; a stale session can wedge
   the camera, most notably on the Hi — power-cycle if it will not come back).
4. **Run the widget:** try **Auto** first for ~30 s; if it reports no media, try
   **Token**; then **Legacy**. For SPARKX i7 start with **Legacy** (no port-9999
   telemetry). For K1 family on 1.3.5.22 start with **Legacy** too; if the
   printer reports `videoInfo.videoEncryption` (check `/info`/telemetry, or just
   try Token), use Auto/Token.
5. **Evidence to post in a GitHub issue** (public, redacted): printer model and
   board code (`F0xx` if shown), firmware version from `/info` and screen,
   output of `curl http://192.168.1.50/info` with serial/MAC removed, HTTP
   status for `:8000` and `:8080`, widget mode used and result
   (`live` / `no-media` / `error`), time to first frame, resolution/FPS if
   visible, whether Creality Print still shows video at the same moment, and
   whether closing Creality Print/phone app changed the result. A
   `chrome://webrtc-internals` dump or packet capture is gold if the maintainer
   asks. Never post serial/MAC/real public IP.

## Recommended next step for the widget

1. **Add a "reported protocol-compatible" section to the compatibility matrix**
   (do not claim live validation until an owner confirms): K1 (fw 1.3.5.22+),
   K1 Max (fw 1.3.5.22+), K1C 2025, K1C classic 1.3.5.22, K1 SE with optional
   camera on 1.3.5.22+, Creality Hi, Ender-3 V4, SPARKX i7. Ask for one
   owner-confirmed row per model/firmware, matching the existing K2 Pro row.
2. **No code change appears necessary for the confirmed group** — they use the
   exact legacy `POST http://<ip>:8000/call/webrtc_local` flow and the offer
   shaping/quirk handling already implemented for the K2. The highest-value
   code tweaks to file are diagnostic/robustness only:
   - Auto mode: if `/info` answers 200 but the `ws://...:9999` token socket is
     refused/absent, treat the printer as legacy immediately instead of waiting
     the 2.5 s token timeout (SPARKX i7 has telemetry on port 80 `/ws`; K2
     legacy firmware has no token). This is a latency/UX tweak, not a
     compatibility fix.
   - Detect obvious non-candidates: if `:8000` is closed and `:8080` serves
     `/?action=stream` (or `/webcam/?action=stream`), show a specific message
     ("MJPEG camera, not the Creality WebRTC stack — see other-printers.md")
     rather than retrying a WebRTC connect forever. Owners of K1 before
     1.3.5.22, Ender-3 V3 family and K2 SE-without-camera will otherwise burn
     attempts on a printer that can never work.
   - Consider documenting "close Creality Print / phone app first" and the
     SPARKX i7 Legacy-first tip in the user-facing troubleshooting notes.
3. **Owner test request:** the single most useful next data point is a K1 or
   K1 Max on firmware 1.3.5.22 (same binary family, a working third-party
   viewer exists), followed by Creality Hi and Ender-3 V4. The 2026 models
   (Ender-3 V3 Neo, SPARKX i8, K3) should be tested only after someone owns one;
   do not add them to the matrix on inference alone.

## Not confirmed / insufficient evidence

- **Ender-3 V3 Neo, SPARKX i8, K3:** built-in cameras confirmed by Creality
  docs, but no public `POST /call/webrtc_local` capture, `/info` dump or working
  viewer. "Likely same stack" is inference from firmware lineage
  (`1.1.x`, Creality OS) and brand, not evidence.
- **K2 SE optional camera:** Creality's own pages contradictory (support page
  lists an "AI Camera" row but the parameter value is malformed; resellers say
  no camera; forum owners say no camera/cable and describe a J10 add-on with a
  K1 AI camera). No public capture of the add-on camera's stream. K2 SE is
  K1-family MIPS hardware, not K2 hardware.
- **Token enforcement beyond K2 Pro F012 (Dec 2026):** the
  `videoInfo.videoEncryption` flag was reported on K1C classic 1.3.5.22
  (2026-11-02) and K1C 2025 (#144 references it), but whether it is enforced on
  those units is unclear: one K1C classic owner got no video in any mode while
  the integration maintainer's same model/firmware worked via go2rtc. Reports
  conflict on firmware/tool versions.
- **K1C 2025 and go2rtc PR #2670:** the PR is still open (created 2026-11-10,
  updated 2026-12-14) and a user reports go2rtc 1.10.0 still failing (0 bytes in
  40 s). Browser/Chromium is reported working, but the widget's specific offer
  shaping has not been tested on a K1C 2025.
- **K1 SE WebRTC direct:** pipeline evidence (`cam_app`/`webrtc_local` active
  after 1.3.5.22) is indirect; no browser-viewer report with the camera fitted.
- **Creality Hi:** exact differences from K2 offer/answer (PT 96/104, duplicate
  `fmtp:104`, 2025 go2rtc UDP glitchiness, camera lock until reboot after an
  unclean session) are documented, but no token-flag report and no widget test.
  Older firmware's "MJPEG otherwise" behavior in ha_creality_ws is unverified.
- **Ender-3 V4:** one community report (DnG-Crafts #13, 2026-05-30) that the K2
  browser viewer works; no `/info` dump, firmware list or token-flag check in
  that report. Firmware `V1.1.0.57` from Creality's support page is the only
  version pinned.
- **SPARKX i7:** conflicting evidence: go2rtc received H.264 and the K2-Camera
  viewer works, but one Home Assistant integration's full browser offer was
  reset by the printer (fw 1.1.5.8) and Mobileraker still spins (fw 1.1.5.10).
  The printer's telemetry WS is reported on port 80 `/ws`, not 9999; whether
  `/info` includes `videoPort`/`wssPort` is not confirmed.
- **K1C Pro:** no such Creality product found; dropped as a lead.
- **Sermoon D3 Pro and other 2023-and-earlier Creality cameras:** built-in
  camera exists on D3 Pro, but no evidence of the Webrtc stack; likely a
  different protocol. Not investigated beyond confirming the platform/age.
- **Non-Creality brands/ODMs:** none found exposing `/call/webrtc_local`; code
  search across GitHub shows only Creality-related projects. This is a
  evidence-scoped negative, not a guarantee.
- **Official Creality documentation of the protocol:** none found; all protocol
  detail is community reverse-engineering. Creality support's only public
  statements are "optimized video stream transmission security" (1.3.5.22) and
  the Creality Print 7.3.3 web-asset logic quoted in ha_creality_ws #144.

## Sources

Primary community (code, issues with captures/logs, reverse-engineering):

- https://github.com/AlexxIT/go2rtc/issues/1600 — K2 Plus support thread; Creality format, SDP quirks, Creality Hi and K1C 2025 comments (2025-02-13 → 2026-06-22).
- https://github.com/AlexxIT/go2rtc/issues/2024 — K1C 2025 fw `V1.0.0.22.20250711S`: payload-type mismatch, browser works, go2rtc fails (2026-01-08).
- https://github.com/AlexxIT/go2rtc/pull/2670 — K1C fw `K1C_V1.1.0.27`; fix for undeclared RTP payload type; open as of 2026-12-14.
- https://github.com/AlexxIT/go2rtc/issues/2398 — K1 Max restream timestamps ~10.5× fast (restream only).
- https://github.com/AlexxIT/go2rtc/blob/master/internal/webrtc/README.md — `#format=creality` docs.
- https://github.com/3dg1luk43/ha_creality_ws/issues/46 — K1C 2025 / K1C classic 1.3.5.22 camera reports (2025-12-19 → 2026-12-05).
- https://github.com/3dg1luk43/ha_creality_ws/issues/60 — Creality Hi WebRTC reports (2026-01).
- https://github.com/3dg1luk43/ha_creality_ws/issues/134 — K1 Max fw 1.3.5.22, go2rtc 1.9.14 pulls 1280×720 @ 15 fps (2026-10).
- https://github.com/3dg1luk43/ha_creality_ws/issues/144 — K2 Pro F012 `videoInfo.videoEncryption` token era (2026-12-02).
- https://github.com/3dg1luk43/ha_creality_ws (README + `docs/internal/reference/02-entities-camera-config.md`) — per-model camera classification and ports.
- https://github.com/OrcaSlicer/OrcaSlicer/issues/14952 — K1/K1 Max 1.3.5.22: MJPEG gone, WebRTC on 8000, working K1 viewer (2026-07 → 2026-12).
- https://github.com/Clon1998/mobileraker/issues/452 — K2 custom WebRTC feed; Hi SDP capture; SparkX i7 fw 1.1.5.10/go2rtc/DTLS comments (2024-12-26 → 2026-12-18).
- https://github.com/DnG-Crafts/K2-Camera/issues/13 — "works on SparkX i7, Creality Hi, and Ender 3 V4" (2026-05-30).
- https://github.com/DnG-Crafts/K2-Camera — legacy browser viewer (`:8000/call/webrtc_local`, `sendrecv`), referenced by issue #13.
- https://github.com/teardownlab/creality-hi-camera-notes — Hi SSH findings: `cam_app`, `webrtc_local` on `:8000`, fw `1.1.0.72` (2026-08-03).
- https://github.com/kkazakov/creality-k2-pro-camera-plugin — K2 Pro fw `v1.1.260206`, go2rtc relay, protocol quirks.
- https://github.com/skilly00/K2-Camera-Fix — K2 Plus fw `V1.1.4.11`, `webrtc_local` on `:8000`.
- https://sw3defy.github.io/Creality-Helper-Script-Wiki-K2-Plus/changelog/ — K2 Plus fw 1.1.8.0 camera support with go2rtc 1.9.15 (Dec 2026).
- https://github.com/kuzubov/farmchestra/blob/v1.0.0/internal/camera/creality.go — independent Go/pion client of the legacy exchange.
- https://github.com/jingjoks/ha-creality-sparkx — SPARKX i7 F022 fw `1.1.5.8`: `/info` port 80, `WS /ws` port 80, Moonraker 7125, `:8000/call/webrtc_local`; reports its browser offer was reset.
- https://github.com/catmargiela/creality-printer-monitor — model camera table; Hi camera lock until reboot after unclean session.
- https://github.com/grant0013/K2-OpenKlipper/issues/4 and `docs/SCREEN-AND-CAMERA.md` — K2 1280×720 @ 15 fps, `webrtc_local` viewer limits (~2), mDNS/ICE requirements (Nov 2026).
- https://github.com/geckotdf/Creality-K2-Camera-Fix — token-era browser viewer (protocol facts only; no license file).
- https://github.com/guilouz/Creality-Helper-Script-Wiki/configurations/configure-camera/ — older K1 helper-script MJPEG URLs (`:4408`/`:4409` `/webcam/`).
- https://raw.githubusercontent.com/oliverbravery/PrintGuard/HEAD/docs/printers.md — secondary summary: K1 older than 1.3.5.22 + K1 SE/Ender-3 V3 = MJPEG :8080; K2/Hi/newer K1 = WebRTC.
- https://helixscreen.org/dev/printers/creality-k2/ — K2 SE is K1-family MIPS hardware.
- https://simplyprint.io/compatibility/creality-ender-3-v4, `/creality-k3`, `/creality-k2-se`, `/creality-ender-3-v3-neo` — secondary compatibility tables (used only for launch dates / built-in camera confirmation).

Official Creality:

- https://www.creality.com/support/k2-se — K2 SE spec page (firmware `V2.3.6.43`; camera row malformed).
- https://www.creality.com/support/k3 — K3 fw `V4.0.3.1.25` (2026-10-25), 720p AI camera monitoring.
- https://www.creality.com/support/sparkx-i7 — SPARKX i7 fw `V1.1.5.10`, 720p AI camera.
- https://www.creality.com/support/ender-3-v4-3d-printer — Ender-3 V4 fw `V1.1.0.57` (2026-03-11).
- https://wiki.creality.com/en/ender-series/ender-3-v4/replace-camera — Ender-3 V4 built-in camera assembly.
- https://www.creality.com/support/ender-3-v3-neo and https://wiki.creality.com/en/ender-series/ender-3-v3-neo/FAQ — Ender-3 V3 Neo built-in camera ("comes standard").
- https://3dprinterhero.com/3d-printers/creality-ender-3-v3-neo/ — secondary firmware log for Ender-3 V3 Neo (`V1.1.0.33` → `V1.1.1.38`, Oct–Nov 2026).
- https://www.creality.com/support/creality-hi-combo and https://www.creality.com/products/creality-hi-combo — Hi built-in camera, fw `V1.1.0.48` (2025-07-15).
- https://www.creality.com/support/sparkx-i8 and https://store.creality.com/pages/sparkx-i8 — SPARKX i8 720p 30 fps AI camera, pre-order/launch status.
- https://www.tomshardware.com/3d-printing/creality-sparkx-i7-review and https://www.fauxhammer.com/reviews/sparkx-i7-review-a-creality-printer-in-disguise-with-a-few-smart-ideas-and-the-same-old-frustrations/ — SPARKX branding ("powered by Creality"), built-in 720p camera.
- https://3dbite.com/creality-k3-klitek-four-nozzle-printer-first-look/ — K3 review notes (Fluidd on port 4408, Klipper/root).
- https://www.theprinterreview.com/guides/creality-3d-printer-lineup-explained — secondary 2026 lineup reference (SPARKX i8 "coming soon", K3/K2 SE status).
- https://simplyprint.io/compatibility/creality-sermoon-d3-pro — Sermoon D3 Pro platform/launch reference (Marlin, 2023).
- https://wiki.creality.com/en/ender-series/ender-3-v3-mega/nebula-camera-installation — Ender-3 V3 Mega optional Nebula camera guide.
- https://www.creality.com/products/creality-ender-5-max — Ender-5 Max camera optional.
- https://wiki.creality.com/en/ender-series/ender-5-max/install-nebula-camera — Nebula camera USB installation.
- https://www.creality.com/products/ender-3-v3-mega — Ender-3 V3 Mega optional Nebula camera.
- https://www.crealitycloud.com/portfolio/65604692183172699d56eea1 — CR-10 SE optional Nebula Camera NC01.
- https://store.creality.com/blogs/all/sermoon-d3-pro-printing-parameter-settings — Sermoon D3 Pro built-in webcam (2023).
- https://www.creality.com/products/creality-k1c-carbon-3d-printer — K1C AI camera built-in.

Creality Community Forum (owner reports, secondary/primary-ish):

- https://forum.creality.com/t/k2se-camera/47535 — K2 SE no camera/no cable; K1 AI camera + P/N 3103110566, J10; compatibility reports.
- https://forum.creality.com/t/solved-k1c-firmware-1-3-5-22-internal-camera-working-again-in-mainsail-fluidd/52668 — K1C/K1 SE 1.3.5.22 `cam_app` + `webrtc_local` running; `input_memfd.so` MJPEG workaround (2026-07-26).
- https://forum.creality.com/t/k1max-firmware-upgrade-to-1-3-5-22-cam-stop-to-work/52653 — K1 Max 1.3.5.22 camera change.
- https://forum.creality.com/t/k1-camera-cable-replacement/53538 — Creality support: 1.3.5.22 "optimized the camera secure stream mechanism".
- https://forum.creality.com/t/after-firmware-update-k1-se-stops-stream-to-home-assistant/52642 — K1 SE camera stops after 1.3.5.22.
- https://forum.creality.com/t/k1c-2025-orcaslicer-workarounds-for-missing-web-interface/47164 — K1C 2025 fw `v1.0.0.22.20250711S`, port summary (8000 WebRTC, 9999 WS, 7125 Moonraker).
- https://forum.creality.com/t/new-k1c-firmware-v1-3-5-22-mono-color/52410 — K1C firmware v1.3.5.22 notes ("Optimize video stream transmission security") and owner workarounds (2026-07/08).
- https://forum.creality.com/t/k2-plus-camera-feed-no-longer-on-port-8000/51384 — K2 / K2 Plus firmware probing (`/info` model F021, videoPort/wssPort 443), 1.1.5.5/1.1.8.0 behavior.
- https://forum.creality.com/t/creality-hi-no-camera-not-live-but-recording-timelapse/52730 — Hi fw 1.1.0.72/73 camera reports (2026-07 → 2026-10).
