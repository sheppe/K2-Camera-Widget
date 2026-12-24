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

Add a row via pull request with the date, printer model, firmware version from
`/info`, mode, result and notes.
