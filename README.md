# K2 Camera Widget

A KDE Plasma 6 desktop widget that shows a live view of your Creality K2-series
printer's built-in camera — with an on/off toggle that genuinely disconnects from
the camera when off and reconnects when back on.

- **Live H.264 video** over the printer's local WebRTC service. No cloud, no Creality account, nothing installed on the printer.
- **Stall-proof by design.** Creality Print's camera regularly locks up mid-print; this widget watches decoded-frame freshness and connection state, and auto-recovers with a fresh session (backoff-capped, never storms).
- **Real toggle:** OFF closes the WebRTC session (the printer stops streaming); ON reconnects with a fresh session and, on newer firmware, a fresh video token.
- **Native widget behavior:** add via "Add Widgets", move/snap in Edit Mode, resize like any other Plasma widget.
- **K2, K2 Plus, K2 Pro** — all confirmed to share the same WebRTC protocol (see [docs/protocol.md](docs/protocol.md)).

## Status

**Planning.** The master plan is [docs/PLAN.md](docs/PLAN.md); seven hand-off-ready
build specs live in [docs/spec/](docs/spec/) (phases 01–07). No release yet.

## How it works

The widget embeds a small self-contained web viewer (Chromium via QtWebEngine) that
speaks the printer's non-standard WebRTC signalling directly: an SDP offer is shaped
to what the firmware expects, wrapped in base64 JSON, and POSTed to the printer's
`webrtc_local` service; video then flows peer-to-peer over the LAN. Token-era
firmware is detected automatically via the printer's telemetry channel.

The viewer part (`src/viewer/`) works standalone in any Chromium browser too.

## Requirements (planned)

- KDE Plasma 6 (X11 or Wayland)
- A Creality K2-series printer on the same LAN
- QtWebEngine with H.264 support (default on Arch; other distros vary — the viewer reports codec problems explicitly)

## License

MIT — see [LICENSE](LICENSE).

Unofficial community project, not affiliated with or endorsed by Creality.
