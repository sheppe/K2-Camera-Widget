# Creality K2 Camera Protocol — Research Reference

Reverse-engineered knowledge of the K2-series camera stack, compiled from multiple
independent community projects and from reading the (unlicensed) reference
implementation geckotdf/Creality-K2-Camera-Fix. This document records **protocol
facts** — all code in this repository is original and must not be copied from that
reference (see the licensing note at the bottom).

## Executive answer

**All confirmed Creality K2 models (K2, K2 Plus, K2 Pro) use the same WebRTC camera
protocol.** The camera is WebRTC-only — no MJPEG, RTSP, or JPEG endpoint exists.
Video is H.264, served by the printer's `cam_app`/`webrtc_local` service. Signalling
is a non-standard HTTP exchange: base64-encoded JSON wrapping an SDP offer/answer.
The K1C shares the same quirk family; the Sparkx i7 (K2-based rebrand) uses the same
stack.

Firmware generation matters more than model. Since ~Nov 2026, firmware paired with
Creality Print 7.3.3 can flip a `videoInfo.videoEncryption` feature flag: a temporary
video token becomes required and the signalling endpoint moves. Both paths are
covered below.

## Endpoints

| Endpoint | Purpose | Notes |
|---|---|---|
| `http://<ip>:8000/` | Stock camera web page | Works on older firmware; blank/broken for many after firmware updates. |
| `POST http://<ip>:8000/call/webrtc_local` | Legacy signalling | Body: base64(JSON `{"type":"offer","sdp":"..."}`), `Content-Type: plain/text`. Response: base64(JSON `{"sdp":"..."}`). No auth. |
| `POST http://<ip>/call/webrtc_local` | Token-era signalling (port 80) | Same shape, plus a `token` field inside the JSON before base64. Community-verified working path on token-enabled firmware. |
| `POST https://<ip>:<videoPort|443>/call/webrtc_local` | Token-era signalling (alternate) | Reported by Creality Print's web assets; self-signed cert. Without a valid token: HTTP 400 `{"code":400,"message":"token error"}`. Used as fallback. |
| `ws://<ip>:9999` | Control/telemetry channel | Print state, telemetry, feature flags, and — token era — temporary video-token requests. Video itself never travels here. |
| `http://<ip>/info` | Device info | JSON: `{"mac", "model", "sn", "version", "videoPort": 443, "wssPort": 443}`. |

## Token-era flow (verified working implementation)

1. Open WebSocket `ws://<ip>:9999`.
2. On open, send: `{"method":"get","params":{"getToken":1}}`.
3. The printer streams telemetry JSON messages; collect `features` from each.
   One message contains a string field `videoToken` — that is the temporary token.
4. Include the token in the signalling request: `{"type":"offer","sdp":...,"token":"<token>"}`,
   base64-encoded, POSTed to `http://<ip>/call/webrtc_local`.
5. Tokens are per-session: request a fresh one on every (re)connect. Never cache.

## Legacy flow

POST `http://<ip>:8000/call/webrtc_local` with `{"type":"offer","sdp":...}` (no token).

On token-era firmware, port 8000 answers `{}` (no `sdp`) and delivers no video —
use the token-era flow above.

## What the client must send (offer shaping)

The printer's `webrtc_local` service expects an offer shaped like Creality Print's:

1. **Transceiver:** `addTransceiver('video', { direction: 'sendrecv' })` (no track
   attached — nothing is sent, but the direction matters to the firmware).
2. **Codec pinning:** `transceiver.setCodecPreferences(H264 codecs only)` from
   `RTCRtpReceiver.getCapabilities('video').codecs`. Abort with a clear error if the
   browser has no H.264 WebRTC decoder.
3. **Filtered offer:** reduce the offer to a **single dynamic (96–127) H.264 payload
   type**, keeping the trailing shared media attributes (ICE candidates, fingerprint,
   setup, ice-ufrag/pwd) intact. Multiple codecs or undeclared payloads are the root
   of the black-screen/stall behavior in generic clients.
4. **Numeric candidates:** modern browsers obfuscate local IPs as mDNS names
   (`xxxxxxxx.local`); some Creality firmware cannot parse those. Replace the address
   field of any `.local` candidate with `192.0.2.1` (TEST-NET-1, reserved and
   non-routable) — the firmware only needs a numeric string, and ICE resolves the
   real LAN route itself. This is the mechanism used by the working reference viewer.
5. **ICE:** no STUN/TURN servers (`iceServers: []`); LAN host candidates only.
   Gathering completes fast; wait for it or cap the wait at ~3 s.
6. **Answer:** the printer's answer decodes to `{"sdp":...}` (type implied — treat as
   `answer`); pass it to `setRemoteDescription`.

## Media details

- H.264 video only; the printer is the DTLS passive side (`setup:passive`).
- Firmware OS: OpenWrt 21.02, Linux 5.4.61, ARM (K2 Pro: armv7l; K2 Plus: armhf).
  Relevant only for on-printer work — this widget never touches the printer.

## Firmware quirks (why Chromium is the right client)

1. **Undeclared RTP payload type.** The answer declares payload types (e.g. `96`, `0`)
   but the actual RTP stream arrives on a third, undeclared PT. Browsers tolerate it
   via codec fallback; strict stacks drop the track (go2rtc #2670, fixed via
   `#format=creality` in v1.9.10).
2. **Duplicate `a=fmtp` lines.** The answer sends two `a=fmtp` lines for one payload;
   the second overwrites `packetization-mode`/`profile-level-id`.
3. **DTLS stall for generic clients.** Repeated reports: ICE reaches `connected`,
   DTLS never completes, no RTP arrives — in non-browser WebRTC clients. Browsers
   and go2rtc-with-Creality-handler succeed.
4. **Keyframe pacing.** One native implementation sends an RTCP PLI every 2 s to
   force keyframes. Browsers do not need this — Chromium requests keyframes itself
   on loss — but it is recorded for completeness.
5. **Trailing CRLF is mandatory.** Chromium's SDP parser rejects an answer whose
   final line is not newline-terminated, blaming whichever line happens to be last
   ("Invalid SDP line"). The `.trim()` of the base64 wrapper must never touch the
   inner SDP text: normalize to exactly one trailing `\r\n` after decoding.
6. **ICE-TCP candidates.** The answer advertises UDP + TCP (active/passive) host
   candidates. Chromium has no passive TCP ICE support; the widget drops TCP
   candidates and connects over UDP (the raw answer also parses once correctly
   newline-terminated).

## Known freeze/lock-up reports (Creality Print)

- Camera freezes over WiFi with no printer-side error (Creality forum, Feb 2025).
- Firmware 1.1.5.5: video dies in Creality Print and in the browser after minutes to
  ~1 hour; downgrading to 1.1.4.x restores it (multiple users, May 2026).
- "Connecting → reconnecting" loops that never recover without an app restart.
- The "connected but zero frames" wedge produced by the payload-type quirk.

Creality Print has no effective client-side recovery. This project's anti-freeze
watchdog design (docs/PLAN.md, requirements R1–R8) is the answer to exactly these
reports.

## Model coverage

| Model | Protocol confirmed | Evidence |
|---|---|---|
| K2 (base) | Yes | geckotdf/Creality-K2-Camera-Fix (token-era firmware tested) |
| K2 Plus | Yes | go2rtc #1600; K2 Plus Helper Script (sw3defy); skilly00/K2-Camera-Fix; OrcaSlicer #8193 |
| K2 Pro | Yes | kkazakov/creality-k2-pro-camera-plugin (firmware v1.1.260206); ha_creality_ws #144 |
| K1C | Same quirk family | go2rtc #2024 |
| Sparkx i7 (K2 rebrand) | Same stack | mobileraker #452 |
| K2 SE | **Unconfirmed** | No community reports found; treat as untested |

## Sources

- https://github.com/AlexxIT/go2rtc/issues/1600 — K2 Plus support request; led to `#format=creality`.
- https://github.com/AlexxIT/go2rtc/blob/master/internal/webrtc/README.md — `webrtc:http://<ip>:8000/call/webrtc_local#format=creality`.
- https://github.com/AlexxIT/go2rtc/pull/2670 — payload-type mismatch root-cause write-up.
- https://github.com/AlexxIT/go2rtc/issues/2024 — K1C variant.
- https://sw3defy.github.io/Creality-Helper-Script-Wiki-K2-Plus/changelog/ — reverse-engineering history.
- https://github.com/kkazakov/creality-k2-pro-camera-plugin — K2 Pro specifics.
- https://github.com/geckotdf/Creality-K2-Camera-Fix — working browser viewer for token-era firmware; source of the WS-9999 token flow, offer shaping, and candidate substitution facts. **No license file — protocol facts only, no code reuse.**
- https://github.com/3dg1luk43/ha_creality_ws/issues/144 — videoEncryption regression details.
- https://github.com/kuzubov/farmchestra/blob/v1.0.0/internal/camera/creality.go — pion reference of the legacy exchange.
- https://github.com/skilly00/K2-Camera-Fix — K2 Plus viewer + Moonraker context.
- https://github.com/Clon1998/mobileraker/issues/452 — K2/Sparkx i7 feed discussion.
- https://forum.creality.com/t/k2-pro-webcam-feed-to-homeassistant-or-frigate/54563 — user-side probing.
- https://forum.creality.com/t/k2-camera-stopped-working/27739 — freeze/regression reports (incl. firmware 1.1.5.5).
- https://forum.creality.com/t/k2-plus-camera-feed-no-longer-on-port-8000/51384 — `/info` endpoint discovery, JoeTaylor95/creality-WebRTC pointer.
