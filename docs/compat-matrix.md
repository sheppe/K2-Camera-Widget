# Firmware compatibility matrix

Protocol details and model coverage: [docs/protocol.md](protocol.md).

Validation reference printer: **K2 Pro (model F012), firmware 1.0.0** (`/info`),
which advertises `videoInfo.videoEncryption` on the port-9999 telemetry channel
(token-era flow).

## Real-printer results

| Date | Printer | Firmware version (/info) | Mode | Result | Notes |
|---|---|---|---|---|---|
| 2026-12-23 | K2 Pro (F012) | 1.0.0 | Auto detect | `live` | 1280×720 H.264, ~125–140 KB/s, zero reconnects over a 25 s run |

Result values: `live` (video renders), `no-media` (connects but no frames),
`error` (message from the status line), `offline` (printer unreachable).

## Mode notes

- **Auto detect** requests a fresh token on every connect when the printer
  advertises `videoInfo.videoEncryption`, then signals over
  `http://<ip>/call/webrtc_local` (with
  `https://<ip>:<videoPort|443>/call/webrtc_local` as fallback). It tries the
  token path first and falls back to the legacy endpoint if no token session is
  available.
- **Token** forces the token path; use it if Auto detect does not start the feed.
- **Legacy** forces `http://<ip>:8000/call/webrtc_local` for firmware without
  token enforcement. On the token-era reference printer above, port 8000 answers
  `{}` (no SDP) and delivers no video; use Auto detect or Token there.

## Reported on other models (not yet owner-validated with this widget)

These printers are reported to expose the same WebRTC camera stack, based on
community evidence collected in [research/other-printers.md](research/other-printers.md)
(2026-12-25). They are not yet validated with this widget — try **Auto detect**,
then **Token**, then **Legacy**, and open an issue with the evidence listed in
that document to add a validated row above.

| Model | Firmware reported | Start with | Notes |
|---|---|---|---|
| K1, K1 Max | 1.3.5.22+ | Legacy | Older firmware is MJPEG-only (`:8080`); 1.3.5.22 moved K1 to the K2 camera stack |
| K1C (classic) | 1.3.5.22 | Legacy, then Token | Token flag reported on some 1.3.5.22 units |
| K1C (2025 hardware) | 1.0.0.x / 1.1.0.x | Legacy, then Token | Same `cam_app` + `webrtc_local` service |
| K1 SE | 1.3.5.22+ | Legacy | Only with the optional camera fitted |
| Creality Hi (Hi Combo) | 1.1.0.x | Legacy | Shared offer quirks; close other viewers first |
| Ender-3 V4 | 1.1.0.x | Legacy | Single community report |
| SPARKX i7 (Creality sub-brand) | 1.1.5.x | Legacy | Telemetry is on port 80 `/ws`, not 9999 — skip Auto's 2.5 s token wait |

Not applicable: **K2 SE** (no built-in camera; optional K1 AI camera unconfirmed),
**Ender-3 V3 / V3 KE / V3 SE / V3 Plus, Ender-5 Max, CR-10 SE, Ender-3 V3 Mega**
(optional MJPEG Nebula cameras only), **K1 family below firmware 1.3.5.22**
(MJPEG only). 2026 models **Ender-3 V3 Neo, SPARKX i8, K3** have built-in
cameras on the same lineage but no public protocol capture yet.

Add a row via pull request with the date, printer model, firmware version from
`/info`, mode, result and notes.
