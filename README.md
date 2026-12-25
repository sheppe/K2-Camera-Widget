<p align="center">
  <img src="assets/logo.svg" width="132" alt="K2 Camera Widget logo">
</p>

# K2 Camera Widget

A KDE Plasma 6 desktop widget that shows a live view of a Creality K2-series
printer's built-in camera, with an on/off switch that disconnects from the
printer when switched off.

**Status:** v0.1.0 — working; verified live on Plasma 6.8.4 / Qt 6.12 (Wayland).
**Homepage:** https://sheppe.github.io/K2-Camera-Widget/
**Support:** https://ko-fi.com/sheppe
**KDE Store:** https://www.opendesktop.org/p/2385337/

<p align="center">
  <img src="assets/screenshot-live.png" width="640" alt="K2 Camera Widget showing a live view of a 3D printer's chamber, with the Camera switch on and the status bar showing Live and Set IP…">
</p>

<p align="center"><sub>Live view of the printer chamber: <strong>Camera</strong> switch on, status bar showing <strong>Live</strong> and the always-available <strong>Set IP…</strong> button.</sub></p>

- **Live 1280×720 H.264 video** over the printer's local WebRTC service, directly
  over the LAN. No cloud, no Creality account, nothing installed on the printer.
- **Real on/off switch.** OFF closes the WebRTC session (the printer stops
  streaming); ON opens a fresh session, including a fresh video token on
  token-era firmware (detected automatically).
- **Stall recovery.** A decoded-frame freshness watchdog and byte-rate stats
  detect a frozen or silent feed; the widget tears the session down and
  reconnects with capped backoff. Terminal errors (no H.264 decoder, token
  rejected, repeated no-media attempts) stop retrying and stay in **Error**
  until you act.
- **Set IP in the widget, any time.** The status bar always shows a **Set IP…**
  button; it opens an in-widget overlay prefilled with the stored address, and
  saving persists the address and applies it to the running viewer immediately.
  Until a printer IP is stored, the status bar also shows the hint
  `Set printer IP to start`. Saving a changed IP or connection mode after a
  terminal **Error** clears the error back to **Off** so the Camera switch can
  be used again.
- **Native Plasma widget.** Add via **Add Widgets**, move and snap in Edit Mode,
  and resize like any other Plasma widget.
- **Models:** K2, K2 Plus and K2 Pro share the WebRTC protocol (see
  [docs/protocol.md](docs/protocol.md)); K2 SE has no built-in camera. Community
  reports put the same camera stack on K1 / K1 Max (firmware 1.3.5.22+), K1C,
  K1 SE (with camera), Creality Hi, Ender-3 V4 and SPARKX i7 — see
  [docs/research/other-printers.md](docs/research/other-printers.md). Live
  validation was done on a K2 Pro (see [docs/compat-matrix.md](docs/compat-matrix.md)).

## Quick start

1. **Clone and install the widget:**

   ```bash
   git clone https://github.com/sheppe/K2-Camera-Widget.git
   cd K2-Camera-Widget
   ./scripts/install.sh
   ```

   The script rebuilds the viewer and installs the widget with
   `kpackagetool6 --type Plasma/Applet --install` (or `--upgrade` when a copy is
   already installed). Manual equivalent:

   ```bash
   ./scripts/sync-viewer.sh
   kpackagetool6 --type Plasma/Applet --install src/plasmoid
   ```

   Then add **K2 Camera Widget** from **Add Widgets**.

2. **Set the printer IP.** The status bar always has a **Set IP…** button; on
   first run it also shows the hint `Set printer IP to start`. Click
   **Set IP…**, enter the printer's LAN address (for example `192.168.1.50`, no
   `http://` and no port), and click **Save**. The overlay is prefilled with the
   current address each time it opens, so a mistyped IP can be corrected at any
   time. Saving a changed IP (or connection mode) after a terminal **Error**
   clears the error to **Off** so the Camera switch works again; while
   connecting or live, a changed IP or mode reconnects straight away, and while
   idle it is just stored. The address can also be set under right-click →
   **Configure**, though the always-visible **Set IP…** button is the reliable
   path and the fallback when the settings dialog is unavailable.

3. **Turn the camera on.** Flip the **Camera** switch in the top-right corner.
   The status bar goes **Off → Connecting… → Live**. Switching off closes the
   session and returns to **Off**.

If the feed does not start, check the printer IP and that the printer is on the
same LAN, then try **Connection mode → Token (newer firmware)** in Configure.

## Settings

Set or change the printer IP from the widget itself with the always-visible
**Set IP…** button in the status bar: the overlay is prefilled with the stored
address, and Save applies the change immediately (reconnecting an active
session, clearing a terminal **Error** back to **Off**, or storing it while
Off).

Right-click the widget to open **Configure** for all settings, including
connection mode, auto-reconnect and video fit. **Configure** is one path; the
always-visible **Set IP…** button is the reliable one and the fallback when the
settings dialog is unavailable on a session. Settings are stored in the
`General` KConfig group:

| Setting | Key | Values |
|---|---|---|
| Printer IP | `printerIp` | LAN address only — no `http://`, no port |
| Connection mode | `autoMode` | 0 = Auto detect (default), 1 = Legacy (port 8000), 2 = Token (newer firmware) |
| Auto-reconnect | `autoReconnect` | On (default) / Off — recover automatically from stalls and drops |
| Video fit | `videoFit` | 0 = Contain (letterbox, whole frame; default), 1 = Cover (fills widget, crops edges) |

## Status bar states

| State | Meaning |
|---|---|
| Off | Camera switch is off; no session is open. |
| Connecting… | Opening a session or waiting for video. |
| Live | Video is flowing. |
| Stalled — recovering | Watchdog saw no fresh frames; the session is torn down and reconnected. |
| Reconnecting… | Waiting out reconnect backoff after a stall or dropped connection. |
| Offline — retrying | Printer unreachable or connection failed before media; retries continue with backoff. |
| Error | Terminal problem (no H.264 decoder, rejected token/signalling, or no media after 3 attempts). Stops retrying until the cause is fixed and the camera is switched on again. |

## Requirements

- KDE Plasma 6 on X11 or Wayland (verified on Plasma 6.8.4 / Qt 6.12, Wayland).
- QtWebEngine at runtime, with H.264 decode support. If Chromium has no H.264
  WebRTC decoder, the widget reports an error instead of showing a black screen.
- A Creality K2-series printer on the same LAN.

## How it works

The widget is a QML Plasmoid that embeds a self-contained HTML/JS viewer in a
`QtWebEngineView`. The viewer speaks the printer's WebRTC signalling directly:
it shapes an SDP offer to what the firmware expects, base64-encodes it as JSON,
and POSTs it to the printer's `webrtc_local` endpoint; video then flows over the
LAN. On token-era firmware — detected from the `videoInfo.videoEncryption`
feature flag on the port-9999 telemetry channel — it first requests a temporary
video token and includes that in the signalling request. Full protocol notes and
sources: [docs/protocol.md](docs/protocol.md).

A `K2CameraClient` state machine owns the session: one WebRTC connection at a
time, a frame-freshness watchdog (`requestVideoFrameCallback`) plus inbound byte
rate from `getStats()`, and reconnects with jittered exponential backoff (1 s
doubling to a 30 s cap, reset after 30 s of healthy video). OFF closes the peer
connection and releases the video. Terminal failures stop in **Error** instead
of looping.

## Standalone viewer

The viewer in `src/viewer/` also runs in Chromium without Plasma, which is
useful for development and debugging:

```bash
python3 -m http.server 8123 -d src/viewer
# open http://localhost:8123/viewer.html in Chromium
```

It has its own Settings panel (printer IP, mode, auto-reconnect, video fit),
Reconnect button, Debug log, and a status line showing byte rate, last-frame age
and reconnect count. The widget packages a generated single-file build of the
same viewer at `src/plasmoid/contents/ui/viewer.html` (gitignored).

## Development

From the repository root:

```bash
# rebuild the packaged single-file viewer from src/viewer/*.mjs + viewer.html
./scripts/sync-viewer.sh

# protocol-layer unit tests (19 tests; CI uses Node 22)
node --test tests/*.test.mjs

# QML lint
qmllint src/plasmoid/contents/ui/main.qml \
       src/plasmoid/contents/config/config.qml \
       src/plasmoid/contents/config/configGeneral.qml

# build the release archive
(cd src/plasmoid && zip -r ../../com.github.k2camerawidget.plasmoid metadata.json contents && zip -qj ../../com.github.k2camerawidget.plasmoid ../../LICENSE)
```

`./scripts/sync-viewer.sh` regenerates
`src/plasmoid/contents/ui/viewer.html`; never edit that file by hand. The
package archive `com.github.k2camerawidget.plasmoid` is a zip with
`metadata.json`, `contents/` and `LICENSE` at its root. Release and store
submission notes are in
[docs/store-listing.md](docs/store-listing.md), with the build workflow in
[CONTRIBUTING.md](CONTRIBUTING.md).

CI (`.github/workflows/ci.yml`) runs on pushes to `main` and on pull requests:
one job runs `node --test tests/*.test.mjs` on Node 22; a second job in an Arch Linux
container runs `./scripts/sync-viewer.sh`, `qmllint` on the three QML files, and
the packaging check (`zip` + `unzip -l`). See
[CONTRIBUTING.md](CONTRIBUTING.md) for the development workflow and rules.

## Support

If K2 Camera Widget is useful to you, you can support development on
[Ko-fi](https://ko-fi.com/sheppe).

## License

GPL-2.0-or-later — see [LICENSE](LICENSE). You can use, study, share and
modify the widget freely; if you distribute a modified version it must stay
under the same license.

Unofficial community project, not affiliated with or endorsed by Creality.
