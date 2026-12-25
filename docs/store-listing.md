# KDE Store submission kit

Ready-to-paste listing for [store.kde.org](https://store.kde.org). Publish the
GitHub release first so the release asset and tag URL below exist.

**Live listing:** <https://www.opendesktop.org/p/2385337/> (product id 2385337,
category Plasma 6 Applets / typeid 706, published 2026-12-25).

## Where to submit

1. Sign in on store.kde.org and open **Add Product**.
2. Product type: **Plasma 6 Extensions** → **Plasma 6 Applets**.
3. Paste the fields below and upload the files listed under
   [Files to upload](#files-to-upload).

The Applets category feeds Plasma's **Add Widgets → Get New Widgets…**
dialog. In practice there is no review gate: the listing goes live as soon as
it is submitted.

## Fields to paste

- **Name:** `K2 Camera Widget`
- **One-line summary:** `Live view of a Creality K2-series printer camera with an on/off toggle`
- **License:** `GPL-2.0-or-later`
- **Homepage:** `https://sheppe.github.io/K2-Camera-Widget/`
- **Source code:** `https://github.com/sheppe/K2-Camera-Widget`
- **Version:** `0.1.0`
- **Release URL:** `https://github.com/sheppe/K2-Camera-Widget/releases/tag/v0.1.0`
- **Support:** `https://ko-fi.com/sheppe`

### Description

```text
K2 Camera Widget is a KDE Plasma 6 desktop widget that shows a live view of a
Creality K2-series printer's built-in camera, with an on/off switch that
disconnects from the printer when switched off.

- Live 1280x720 H.264 video over the printer's local WebRTC service, directly
  over the LAN. No cloud, no Creality account, nothing installed on the printer.
- Real on/off switch: OFF closes the WebRTC session so the printer stops
  streaming; ON opens a fresh session, including a fresh video token on
  token-era firmware (detected automatically).
- Automatic recovery: a frame-freshness watchdog and byte-rate stats detect a
  frozen or silent feed and reconnect with capped backoff. Terminal errors (no
  H.264 decoder, token rejected, repeated no-media attempts) stop retrying and
  stay in Error until you act.
- Set IP... is always in the status bar: it opens an overlay prefilled with the
  stored address, and Save persists the address and applies it immediately.
  Saving a changed IP or connection mode after a terminal Error clears it back
  to Off so the Camera switch can be used again.
- Native Plasma widget: add via Add Widgets, move and snap in Edit Mode, and
  resize like any other Plasma widget.
- Models: K2, K2 Plus and K2 Pro share the WebRTC protocol; K2 SE has no
  built-in camera. K1, K1 Max, K1C, K1 SE (with camera), Creality Hi,
  Ender-3 V4 and SPARKX i7 are community-reported to work. Live validation
  was done on a K2 Pro (firmware 1.0.0).
- Requirements: KDE Plasma 6 on X11 or Wayland, QtWebEngine with H.264 decode
  support, and a Creality K2-series printer on the same LAN.

If K2 Camera Widget is useful to you, you can support development at
https://ko-fi.com/sheppe.

GPL-2.0-or-later. Unofficial community project, not affiliated with or endorsed
by Creality.
```

## Suggested tags

`plasma6`, `plasmoid`, `widget`, `kde`, `creality`, `k2`, `k2-plus`,
`k2-pro`, `3d-printing`, `3d-printer`, `webcam`, `camera`, `webrtc`,
`live-view`, `monitoring`.

## Files to upload

- **Product file:** `com.github.k2camerawidget.plasmoid` — the GitHub release
  asset built with the steps in
  [CONTRIBUTING.md](../CONTRIBUTING.md#packaging-and-ci).
- **Preview image:** `assets/logo-512.png` — the 512x512 logo render.
- **Screenshot:** `assets/screenshot-live.png` — 905x635 live view of the
  printer chamber with the Camera switch on and the status bar showing `Live`
  and `Set IP…`.
- **Recommended later:** add 1–2 more screenshots — the Set IP overlay and an
  error/status example. Screenshots must not contain personal data: no IP
  addresses, hostnames, file paths or desktop notifications. Use a
  documentation-safe address such as `192.168.1.50` for the Set IP overlay.

## Archive contents

The uploaded `com.github.k2camerawidget.plasmoid` is a zip with these entries
at its root:

- `metadata.json` — plugin metadata (Id `com.github.k2camerawidget`, version
  `0.1.0`, license `GPL-2.0-or-later`)
- `contents/` — the plasmoid QML and bundled viewer
- `LICENSE` — GNU General Public License v2 text (GPL-2.0-or-later)

## Checklist

- [ ] GitHub release `v0.1.0` exists with `com.github.k2camerawidget.plasmoid`
      attached.
- [ ] The release URL above matches the published release.
- [ ] Category is **Plasma 6 Extensions → Plasma 6 Applets**.
- [ ] Preview image and screenshot are the clean renders in `assets/`.
