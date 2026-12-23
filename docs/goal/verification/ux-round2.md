# UX review — Round 3: K2 Camera Widget surface (phases 04+05)

- Reviewer: ux-designer
- Date: 2026-12-23
- Scope: `src/plasmoid/contents/ui/main.qml`, `src/plasmoid/contents/config/config.qml`, `src/plasmoid/contents/config/configGeneral.qml`, `src/viewer/viewer.html`, `src/viewer/app.mjs` (for behavior the UI depends on), `src/plasmoid/contents/ui/viewer.html` (generated build)
- Method: static review only. No GUI session, no printer, no browser. Installed QML module metadata (`/usr/lib/qt6/qml/...qmltypes`, `qmldir`) and filesystem checks used to verify the Plasma 6 API/module claims. Contrast ratios computed from the CSS hex values.
- Generated file note: `src/plasmoid/contents/ui/viewer.html` is byte-fresh — lines 1–61 of the markup are identical to `src/viewer/viewer.html`, and the inlined module script (lines 62–708) contains the current `K2TerminalError`/offline/`lastFrameAge` code. Every `viewer.html` edit below must be followed by `./scripts/sync-viewer.sh`; the packaged copy is currently untracked by design.

---

## Verdict

**NO-SHIP.** The core interaction works only through the accidental HTML chrome. The QML surface promised by the phase 05 spec — switch, status bar, Configure dialog — is either non-functional (missing config schema / wrong module import / removed PlasmaCore singletons / `viewerState` never invoked) or collides with a second control set that the embedded viewer still renders. The concept is right and the fixes are small and mechanical; the "one surface owns on/off, status, and settings" decision in F-07 is the main design call.

Priority count: **7 × P1 (blocking), 9 × P2 (should-fix), 5 × P3 (nice-to-have).**

---

## P1 — Blocking

### F-01 — Settings dialog cannot load: wrong QML module import
**Where:** `src/plasmoid/contents/config/config.qml:1`
```
1|import org.kde.plasmaconfiguration
```
No such module exists. The installed module on this Plasma 6.8 system is `org.kde.plasma.configuration` (`/usr/lib/qt6/qml/org/kde/plasma/configuration/qmldir` declares `module org.kde.plasma.configuration`; no `org.kde.plasmaconfiguration` directory exists), and system plasmoids import it the same way (e.g. `org.kde.desktopcontainment/contents/config/config.qml`).

**Recommendation (verbatim):** replace line 1 of `src/plasmoid/contents/config/config.qml` with:
```qml
import org.kde.plasma.configuration
```

### F-02 — Configuration schema/defaults missing: no `contents/config/main.xml`
**Where:** `src/plasmoid/contents/config/` (file absent; keys referenced at `main.qml:14, 20, 22, 23`)

`Plasmoid.configuration` is populated from `contents/config/main.xml`. Without it, `plasmoid.configuration.printerIp / autoMode / autoReconnect / videoFit` have no schema and no defaults; the config dialog's `cfg_*` aliases (`configGeneral.qml:6-9`) bind to nothing meaningful, and the intended defaults (`autoMode=0`, `autoReconnect=true`, `videoFit=0`) do not exist — so the checkbox default contradicts the viewer's own default (`app.mjs:34`).

**Recommendation:** create `src/plasmoid/contents/config/main.xml` with exactly:
```xml
<?xml version="1.0" encoding="UTF-8"?>
<kcfg xmlns="http://www.kde.org/standards/kcfg/1.0"
      xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
      xsi:schemaLocation="http://www.kde.org/standards/kcfg/1.0
                          http://www.kde.org/standards/kcfg/1.0/kcfg.xsd">
  <kcfgfile name=""/>
  <group name="General">
    <entry name="printerIp" type="String">
      <default></default>
    </entry>
    <entry name="autoMode" type="Int">
      <default>0</default>
    </entry>
    <entry name="autoReconnect" type="Bool">
      <default>true</default>
    </entry>
    <entry name="videoFit" type="Int">
      <default>0</default>
    </entry>
  </group>
</kcfg>
```

### F-03 — QML uses `PlasmaCore.Units` / `PlasmaCore.Theme`, removed in Plasma 6
**Where:** `src/plasmoid/contents/ui/main.qml:73, 82, 88, 92, 98`
```
73|            anchors.margins: PlasmaCore.Units.smallSpacing
82|            height: PlasmaCore.Units.gridUnit * 2
88|                spacing: PlasmaCore.Units.smallSpacing
92|                    font.pointSize: PlasmaCore.Theme.smallestFont.pointSize
98|                    font.pointSize: PlasmaCore.Theme.smallestFont.pointSize
```
The `org.kde.plasma.core` typeinfo (`corebindingsplugin.qmltypes`) contains no `Units` or `Theme` type (only `Plasma::Types`), and KDE's Plasma 6 porting guide maps `PlasmaCore.Units.* → Kirigami.Units.*` and `PlasmaCore.Theme.* → Kirigami.Theme.*` (`smallestFont → smallFont`). As written these bindings raise `TypeError: Cannot read property … of undefined` at runtime, breaking the switch margins and status bar geometry.

**Recommendation:** add `import org.kde.kirigami as Kirigami` and drop the now-unused `import org.kde.plasma.core as PlasmaCore` in `main.qml`, then apply the F-08 full replacement (all `PlasmaCore.Units` → `Kirigami.Units`, `PlasmaCore.Theme` → `Kirigami.Theme`; status text moves from `smallestFont` to `defaultFont` — see F-10).

### F-04 — QML switch and status bar never receive viewer state
**Where:** `src/viewer/app.mjs:71-77` (state listener) vs `src/plasmoid/contents/ui/main.qml:60-66`
```
app.mjs:71-77
71|client.addEventListener('state', event => {
72|  const { state, detail } = event.detail;
73|  setStatus(state, detail || '');
74|  if (state === 'live') { toggle.checked = true; }
75|  else if (state === 'idle') { toggle.checked = false; }
76|  logLine(`state: ${state}${detail ? ` (${detail})` : ''}`);
77|});
```
`window.k2bridge?.viewerState(...)` is called only in the no-host branch at `app.mjs:87`. The bridge method `main.qml:60-66` — the only place that updates `toggleSwitch.checked`, `statusState`, `statusDetail` and sets `statusBar.visible = true` — is never invoked on real state changes. Consequence: the QML status bar stays hidden forever (`main.qml:84 visible: false`) and the QML switch never reflects offline/error/auto-reconnect behavior.

**Recommendation:** in `src/viewer/app.mjs`, replace the listener above with:
```js
client.addEventListener('state', event => {
  const { state, detail } = event.detail;
  const rawDetail = detail || '';
  const shownDetail = friendlyDetail(rawDetail);
  setStatus(state, shownDetail);
  window.k2bridge?.viewerState(state, shownDetail);
  toggle.checked = ACTIVE_STATES.includes(state);
  placeholder.hidden = state !== 'idle';
  logLine(`state: ${state}${rawDetail ? ` (${rawDetail})` : ''}`);
});
```
and define near the top of `app.mjs` (with the element refs):
```js
const placeholder = $('placeholder');
const ACTIVE_STATES = ['connecting', 'live', 'stalled', 'reconnecting', 'offline'];
```
(`placeholder` is added in F-14; `friendlyDetail` in F-09. The status bar is made visible by default in the F-08 `main.qml` replacement.)

### F-05 — First run dead-ends silently when the switch is flipped with no IP set
**Where:** `src/plasmoid/contents/ui/main.qml:74` → `src/viewer/app.mjs:136` → `src/viewer/app.mjs:125`
```
main.qml:74   onToggled: bridge.toggleRequested(checked)
app.mjs:136   bridge.toggleRequested.connect(on => { if (on) window.k2.connect(); else window.k2.disconnect(); });
app.mjs:125   connect: () => { if (config.host) { client.host = config.host; client.mode = config.mode; client.connect(); } },
```
With the default empty IP, flipping the primary QML switch does nothing at all — no error, no status text, switch stays ON. The "Set the printer IP" guidance only exists on the HTML checkbox path (`app.mjs:83-90`, `start()`).

**Recommendation:** in `src/viewer/app.mjs` `initBridge()`, change the connection to call `start()`/`stop()`:
```js
      bridge.toggleRequested.connect(on => { if (on) start(); else stop(); });
```
In `start()` (`app.mjs:84-89`) replace the message string `'set the printer IP via widget settings'` with `'Set the printer IP in Configure (right-click the widget)'` in both the `setStatus` and `viewerState` calls.

### F-06 — `offline` state is invisible and its reason is discarded
**Where:** `src/viewer/client.mjs:153-155`, `281-291`
```
154|      this.setState('offline', error.message);
155|      this._scheduleReconnect(myAttempt);
...
287|    this.setState('reconnecting');
```
`_scheduleReconnect` synchronously overwrites `offline` with `reconnecting` (and then with empty detail). The printer-off / wrong-IP case — the #1 anticipated failure — therefore displays `reconnecting` forever, with no detail, in the status line and violates the PLAN R5 expectation that unreachable printers show `offline`.

**Recommendation:** in `src/viewer/client.mjs` `_scheduleReconnect`, replace line 287 (`this.setState('reconnecting');`) with:
```js
    if (this.state !== 'offline') {
      this.setState('reconnecting');
    }
```
This holds `offline` (with its detail) through the backoff delay; the next attempt sets `connecting`; post-live stalls/drops still show `reconnecting`. Pair with F-09 for actionable detail text.

### F-07 — Dual control surfaces overlap and duplicate; embedded mode must own one surface
**Where:** `src/plasmoid/contents/ui/main.qml:69-102` vs `src/viewer/viewer.html:14, 23, 35-57`
```
main.qml:69-75   PlasmaComponents3.Switch { anchors.right: parent.right; anchors.top: parent.top; … }
viewer.html:14   .controls { position: absolute; top: 10px; right: 10px; … }
viewer.html:35-40 <div class="controls"> Settings | Debug | Reconnect | [x] Camera </div>
main.qml:77-102  Rectangle { id: statusBar; anchors.bottom: parent.bottom; height: gridUnit * 2 }
viewer.html:23   #status { position: absolute; left: 10px; bottom: 10px; … }
viewer.html:42-57 #settingsPanel { top: 10px; left: 10px; width: 260px; }  (duplicate of Configure)
```
Two toggles sit on the same top-right pixels (the QML Switch paints over the HTML `Camera` checkbox and intercepts its clicks); the QML status bar covers the HTML status line at the bottom. There are also two Settings surfaces with different storage: QML Configure (KConfig, one-way push to the page at `app.mjs:137-141`) and the HTML Settings panel (localStorage via `app.mjs:44-56`; edits there are silently reverted on next widget start and do not update `client.mode`/`client.host` until a reconnect). HTML `Reconnect` is a third on/off-adjacent control.

**Decision — which surface owns what (embedded widget only):**
- **QML owns:** on/off Switch (top-right), status bar (bottom, all seven states), settings via the standard **Configure** dialog (right-click → Configure; `configGeneral.qml`).
- **HTML owns:** the video surface only. In embedded mode hide `.controls`, `#status`, `#settingsPanel`, `#debug`. The standalone viewer (`src/viewer` served over HTTP) keeps all its controls — that is its purpose, and Debug stays available there.
- Do not keep two settings stores. The HTML panel is removed from the widget path entirely.

**Recommendation:**
1. In `src/viewer/app.mjs` `initBridge()`, immediately after `if (!bridge) return resolve();` add:
```js
      document.body.classList.add('embedded');
```
2. In `src/viewer/viewer.html` `<style>`, add before the `[hidden]` rule:
```css
  body.embedded .controls,
  body.embedded #status,
  body.embedded #settingsPanel,
  body.embedded #debug { display: none !important; }
```
3. In the F-08 `main.qml` replacement, the switch and status bar already own the top-right and bottom strips; the F-08 scrim backs the switch for contrast over video.

---

## P2 — Should-fix

### F-08 — QML switch state mapping: `offline` excluded; flicker and state/color mapping missing
**Where:** `src/plasmoid/contents/ui/main.qml:61-62, 63, 84, 91-99`
```
61|                toggleSwitch.checked = (state === "live" || state === "connecting" ||
62|                                        state === "stalled" || state === "reconnecting")
63|                statusState.text = state
```
With F-04 wired as-is, every offline→reconnecting cycle flips the switch OFF and back ON; on terminal error the switch shows OFF with no visual distinction from a user-requested off. Nothing distinguishes the seven states visually in QML (no color, no human labels), the status bar is hidden until a state event, and long detail strings overflow the `Row` (`main.qml:86-101`).

**Recommendation:** replace the whole of `src/plasmoid/contents/ui/main.qml` with:
```qml
import QtQuick
import QtQuick.Layouts
import QtWebChannel
import QtWebEngine
import org.kde.kirigami as Kirigami
import org.kde.plasma.components as PlasmaComponents3
import org.kde.plasma.plasmoid

PlasmoidItem {
    id: root
    preferredRepresentation: fullRepresentation

    property string feedState: "idle"

    function modeString() {
        const modes = ['auto', 'legacy', 'token']
        const index = plasmoid.configuration.autoMode
        return modes[index] || 'auto'
    }

    function currentConfig() {
        return {
            host: String(plasmoid.configuration.printerIp || '').trim(),
            mode: modeString(),
            autoReconnect: plasmoid.configuration.autoReconnect !== false,
            videoFit: ['contain', 'cover'][plasmoid.configuration.videoFit] || 'contain'
        }
    }

    function stateLabel(state) {
        switch (state) {
        case 'connecting': return i18n('Connecting…')
        case 'live': return i18n('Live')
        case 'stalled': return i18n('Stalled — recovering')
        case 'reconnecting': return i18n('Reconnecting…')
        case 'offline': return i18n('Printer offline — retrying')
        case 'error': return i18n('Error')
        default: return i18n('Off')
        }
    }

    function stateColor(state) {
        switch (state) {
        case 'live': return Kirigami.Theme.positiveTextColor
        case 'offline':
        case 'error': return Kirigami.Theme.negativeTextColor
        case 'connecting':
        case 'stalled':
        case 'reconnecting': return Kirigami.Theme.neutralTextColor
        default: return Kirigami.Theme.textColor
        }
    }

    fullRepresentation: Item {
        anchors.fill: parent
        Layout.minimumWidth: Kirigami.Units.gridUnit * 16
        Layout.minimumHeight: Kirigami.Units.gridUnit * 11
        Layout.preferredWidth: Kirigami.Units.gridUnit * 24
        Layout.preferredHeight: Kirigami.Units.gridUnit * 16

        WebEngineView {
            id: webView
            anchors.fill: parent
            url: Qt.resolvedUrl("viewer.html")

            settings.localContentCanAccessRemoteUrls: true
            settings.javascriptCanAccessClipboard: false

            // Accept the printer's self-signed certificate for the token-era
            // https fallback. LAN-only widget; scope is the configured printer.
            onCertificateError: function (error) {
                error.acceptCertificate()
            }

            webChannel: WebChannel {
                id: channel
                registeredObjects: [bridge]
            }
        }

        QtObject {
            id: bridge
            WebChannel.id: "k2bridge"

            signal toggleRequested(bool on)
            signal configChanged(var config)

            function viewerReady() {
                configChanged(currentConfig())
            }
            function viewerState(state, detail) {
                root.feedState = state || "idle"
                toggleSwitch.checked = (state === "connecting" || state === "live" ||
                                        state === "stalled" || state === "reconnecting" ||
                                        state === "offline")
                statusDetail.text = String(detail || "")
            }
        }

        Rectangle {
            anchors.top: parent.top
            anchors.right: parent.right
            anchors.margins: Kirigami.Units.smallSpacing
            width: toggleSwitch.implicitWidth + Kirigami.Units.smallSpacing * 2
            height: toggleSwitch.implicitHeight + Kirigami.Units.smallSpacing
            radius: height / 2
            color: Qt.rgba(Kirigami.Theme.backgroundColor.r,
                           Kirigami.Theme.backgroundColor.g,
                           Kirigami.Theme.backgroundColor.b, 0.8)

            PlasmaComponents3.Switch {
                id: toggleSwitch
                anchors.centerIn: parent
                text: i18n("Camera")
                Accessible.name: i18n("Printer camera")
                Accessible.description: i18n("Turn the printer camera feed on or off")
                focusPolicy: Qt.StrongFocus
                onToggled: bridge.toggleRequested(checked)
            }
        }

        Rectangle {
            id: statusBar
            anchors.left: parent.left
            anchors.right: parent.right
            anchors.bottom: parent.bottom
            height: Kirigami.Units.gridUnit * 2
            color: Kirigami.Theme.backgroundColor
            visible: true

            Row {
                anchors.verticalCenter: parent.verticalCenter
                x: Kirigami.Units.smallSpacing
                width: parent.width - Kirigami.Units.smallSpacing * 2
                spacing: Kirigami.Units.smallSpacing

                PlasmaComponents3.Label {
                    id: statusState
                    color: root.stateColor(root.feedState)
                    font.pointSize: Kirigami.Theme.defaultFont.pointSize
                    font.weight: Font.Bold
                    text: root.stateLabel(root.feedState)
                }
                PlasmaComponents3.Label {
                    id: statusDetail
                    width: Math.max(0, parent.width - statusState.width - parent.spacing)
                    color: Kirigami.Theme.textColor
                    opacity: 0.8
                    font.pointSize: Kirigami.Theme.smallFont.pointSize
                    elide: Text.ElideRight
                    maximumLineCount: 1
                }
            }
        }
    }

    Connections {
        target: plasmoid.configuration
        function onPrinterIpChanged() { bridge.configChanged(currentConfig()) }
        function onAutoModeChanged() { bridge.configChanged(currentConfig()) }
        function onAutoReconnectChanged() { bridge.configChanged(currentConfig()) }
        function onVideoFitChanged() { bridge.configChanged(currentConfig()) }
    }
}
```
Rationale: `offline` is an active retrying state so the switch stays ON; only `idle`/`error` (no session) show OFF; label + color make the seven states distinguishable at a glance (green live, red error/offline, amber connecting/stalled/reconnecting, plain Off); the status bar is visible from launch showing `Off`; detail elides instead of clipping. The `Layout.minimum*` values fix F-12; the `Kirigami` colors fix F-10/F-03; the labeled, accessible, scrimmed switch fixes F-11.

### F-09 — Status copy is raw state-machine jargon; error details are not actionable and are lost
**Where:** `src/viewer/app.mjs:66-69, 71-77, 87, 117`; `src/viewer/client.mjs:138, 99, 108, 272-273`
```
app.mjs:66-69   statusLine.textContent = detail ? `${text} — ${detail}` : text;  statusLine.dataset.state = text;
app.mjs:87      'set the printer IP via widget settings'
app.mjs:117     setStatus('live', `${…} KB/s · age ${age} · reconnects ${s.reconnects}`);
```
Problems: after toggling off the line reads `idle` (it should read `off`, which is what the initial markup shows at `viewer.html:60`); `stalled`/`reconnecting`/`offline` are not user language; details carry an internal `camera:` prefix and raw browser errors (`Failed to fetch`, `HTTP 400: {"code":400,"message":"token error"}`); the one actionable remediation (`try Connection mode = Token`, `client.mjs:273`) only appears on the pre-media cap path, not on unreachable/HTTP-error paths.

**Recommendation:** in `src/viewer/app.mjs`, replace `setStatus` (`:66-69`) and add the mappings:
```js
const STATE_TEXT = {
  idle: 'off',
  connecting: 'connecting…',
  live: 'live',
  stalled: 'stalled',
  reconnecting: 'reconnecting…',
  offline: 'printer offline',
  error: 'error',
};

function friendlyDetail(detail) {
  const text = String(detail || '').replace(/^camera:\s*/, '');
  if (/failed to fetch|networkerror|load failed|timed out/i.test(text)) {
    return 'printer not responding — check it is powered on and the IP is correct';
  }
  if (/token error|HTTP 40[13]/i.test(text)) {
    return 'printer rejected the token — try Connection mode = Token';
  }
  if (/requires a video token/i.test(text)) {
    return 'firmware needs a token — try Connection mode = Token';
  }
  if (/no video after|no media/i.test(text)) {
    return 'no video — check the printer, then try Connection mode = Token';
  }
  if (/H\.264/i.test(text)) {
    return 'no H.264 decoder available in this viewer';
  }
  return text;
}

function setStatus(state, detail = '') {
  const label = STATE_TEXT[state] || state;
  statusLine.textContent = detail ? `${label} — ${detail}` : label;
  statusLine.dataset.state = state;
}
```
Keep the raw detail in `logLine` (Debug). `data-state` now carries the raw state so the CSS selectors at `viewer.html:24-26` keep working. Combined with F-06, an unplugged printer shows `offline — printer not responding — check it is powered on and the IP is correct`.

### F-10 — Hardcoded colors and undersized text in QML
**Where:** `src/plasmoid/contents/ui/main.qml:83, 91, 97` (colors) and `:92, 98` (font size)

| Line | Current | Replace with |
|---|---|---|
| 83 | `color: Qt.rgba(0, 0, 0, 0.55)` | `color: Kirigami.Theme.backgroundColor` (opaque; 55% black over white video leaves `#9fb2bd` at 2.16:1 — fails readability) |
| 91 | `color: "#e8ecef"` | `color: root.stateColor(root.feedState)` (uses `Kirigami.Theme.textColor` / `positiveTextColor` / `negativeTextColor` / `neutralTextColor`) |
| 97 | `color: "#9fb2bd"` | `color: Kirigami.Theme.textColor` with `opacity: 0.8` |
| 92, 98 | `font.pointSize: PlasmaCore.Theme.smallestFont.pointSize` | state: `Kirigami.Theme.defaultFont.pointSize` (+ bold); detail: `Kirigami.Theme.smallFont.pointSize` |

All applied in the F-08 replacement file. The scrim around the switch uses `Kirigami.Theme.backgroundColor` at 0.8 alpha so the switch stays visible over bright frames; the status bar is opaque theme background for guaranteed contrast. No hardcoded color remains in any QML file (`configGeneral.qml` and `config.qml` have none).

### F-11 — Toggle discoverability and keyboard/a11y basics
**Where:** `src/plasmoid/contents/ui/main.qml:69-75`
The switch is a bare `PlasmaComponents3.Switch` in the top-right corner over live video: no label, no tooltip, no `Accessible.name`, no focus policy, and no contrast backing. A first-time user sees a blank video area plus an unlabeled switch (and until F-04/F-07 are fixed, nothing else in QML).

**Recommendation:** applied in F-08's replacement: `text: i18n("Camera")`, `Accessible.name: i18n("Printer camera")`, `Accessible.description: i18n("Turn the printer camera feed on or off")`, `focusPolicy: Qt.StrongFocus`, and a rounded `Kirigami.Theme.backgroundColor` scrim behind the switch. Declared after `WebEngineView` so it stays on top and clickable; Space toggles it when the widget has focus.

### F-12 — No minimum widget size: video/controls collapse when resized small
**Where:** `src/plasmoid/contents/ui/main.qml:27-28` (`fullRepresentation: Item { anchors.fill: parent }` has no `Layout.minimumWidth/Height` or preferred size); `viewer.html:17` (`#settingsPanel { width: 260px }` fixed); `viewer.html:14` (`.controls` single-line flex row ≈ 300 px wide, no wrap).

With no Layout hints Plasma lets the widget shrink to a tiny rectangle: a 2×gridUnit status bar alone can fill it, and the HTML controls clip off the right edge (`body { overflow: hidden }`). `videoFit` behaves correctly (CSS `object-fit` on a 100%/100% video element handles contain/cover at any size), so the fix is only the size floor and the standalone viewer's narrow-width CSS.

**Recommendation:** in the F-08 replacement (already included):
```qml
Layout.minimumWidth: Kirigami.Units.gridUnit * 16
Layout.minimumHeight: Kirigami.Units.gridUnit * 11
Layout.preferredWidth: Kirigami.Units.gridUnit * 24
Layout.preferredHeight: Kirigami.Units.gridUnit * 16
```
For the standalone viewer (`src/viewer/viewer.html`), change line 14 `.controls` to add `flex-wrap: wrap; justify-content: flex-end; max-width: calc(100% - 20px);` and line 17 `#settingsPanel` to `top: 52px; left: 10px; width: min(260px, calc(100% - 20px));` so the panel does not overlap the controls row on narrow windows.

### F-13 — Changing Connection mode while active has no effect
**Where:** `src/viewer/app.mjs:137-141`
```
137|      bridge.configChanged.connect(next => {
138|        const oldHost = config.host;
139|        applyConfig(next, { persist: false });
140|        if (oldHost !== config.host && client.state !== 'idle') window.k2.connect();
141|      });
```
Only host changes trigger a reconnect. The widget's own error text tells the user to "try Connection mode = Token"; when they do that in Configure, `config.mode` updates but `client.mode` is unchanged and auto-retries keep using the old mode until the user toggles off/on. Same silent no-op for edits while `state === 'error'`.

**Recommendation:** replace the `configChanged` handler in `src/viewer/app.mjs` with:
```js
      bridge.configChanged.connect(next => {
        const oldHost = config.host;
        const oldMode = config.mode;
        applyConfig(next, { persist: false });
        const active = ACTIVE_STATES.includes(client.state);
        if (active && (oldHost !== config.host || oldMode !== config.mode)) window.k2.connect();
      });
```
(`window.k2.connect()` copies `config.host`/`config.mode` onto the client and tears down the old attempt; `ACTIVE_STATES` is defined in F-04.)

### F-14 — Off state is a blank black rectangle
**Where:** `src/viewer/viewer.html:11-13, 33` (video with `background: #000` on page `#0c0e10`), `viewer.html:60` (`off` status); no placeholder in QML either.

When off, the widget is an unexplained dark rectangle. Even with the labeled switch (F-11), an explicit idle cue reduces "is this broken?" doubt and helps first-run users who have not configured an IP.

**Recommendation:**
1. In `src/viewer/viewer.html` body, add immediately after `<video …></video>`:
```html
<div id="placeholder">Camera off</div>
```
2. In its `<style>`, add:
```css
  #placeholder { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
                 font-size: 14px; color: #9fb2bd; z-index: 2; pointer-events: none; }
```
3. In `app.mjs`, the F-04 listener already does `placeholder.hidden = state !== 'idle';` (the `[hidden]` rule at `viewer.html:29` hides it). It stays visible through the no-IP error because the client never leaves `idle`.

### F-15 — Settings field validation and helper copy
**Where:** `src/plasmoid/contents/config/configGeneral.qml:11-30`
- IP field accepts anything (including `http://192.168.1.50`, `192.168.1.50:8000`, spaces); `main.qml:20` only trims, so a pasted URL becomes a confusing runtime `Failed to fetch`.
- "Token (newer firmware)" (`:19`, and `viewer.html:49`) gives no clue what Token means or when to pick it; the widget's own error text references "Connection mode = Token" so the label must match exactly.
- Video fit labels (`:29`, `viewer.html:54-55`) do not say that Cover crops.

**Recommendation:** replace the whole of `src/plasmoid/contents/config/configGeneral.qml` with:
```qml
import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import org.kde.kirigami as Kirigami

Kirigami.FormLayout {
    property alias cfg_printerIp: printerIpField.text
    property alias cfg_autoMode: autoModeField.currentIndex
    property alias cfg_autoReconnect: autoReconnectBox.checked
    property alias cfg_videoFit: videoFitField.currentIndex

    TextField {
        id: printerIpField
        Kirigami.FormData.label: i18n("Printer IP address:")
        placeholderText: i18n("e.g. 192.168.1.50")
        validator: RegularExpressionValidator {
            regularExpression: /^[0-9A-Za-z.:\-\[\]]*$/
        }
    }
    Label {
        text: i18n("The printer's LAN address only — no http:// and no port.")
        font: Kirigami.Theme.smallFont
        opacity: 0.7
        wrapMode: Text.Wrap
        Layout.maximumWidth: Kirigami.Units.gridUnit * 20
    }
    ComboBox {
        id: autoModeField
        Kirigami.FormData.label: i18n("Connection mode:")
        model: [
            i18n("Auto detect"),
            i18n("Legacy (port 8000)"),
            i18n("Token (newer firmware)")
        ]
    }
    Label {
        text: i18n("Leave on Auto detect. If the feed still stays off, try Token.")
        font: Kirigami.Theme.smallFont
        opacity: 0.7
        wrapMode: Text.Wrap
        Layout.maximumWidth: Kirigami.Units.gridUnit * 20
    }
    CheckBox {
        id: autoReconnectBox
        Kirigami.FormData.label: i18n("Auto-reconnect:")
        text: i18n("Recover the feed if it stalls or drops")
    }
    ComboBox {
        id: videoFitField
        Kirigami.FormData.label: i18n("Video fit:")
        model: [
            i18n("Contain (letterbox — shows the whole frame)"),
            i18n("Cover (fills the widget — crops edges)")
        ]
    }
}
```
And in `src/viewer/viewer.html:54-55` change the two `<option>` texts to match:
```html
    <option value="contain">Contain (letterbox — shows the whole frame)</option>
    <option value="cover">Cover (fills the widget — crops edges)</option>
```
Also update the standalone HTML settings panel:
- after the `#hostField` input (`viewer.html:44`) add:
```html
  <p style="margin:4px 0 0; font-size:11px; color:#9fb2bd;">The printer's LAN address only — no http:// and no port.</p>
```
- after the `#modeField` select (`viewer.html:50`) add:
```html
  <p style="margin:4px 0 0; font-size:11px; color:#9fb2bd;">Leave on Auto detect. If the feed still stays off, try Token.</p>
```

### F-16 — HTML status/controls contrast and size over video
**Where:** `src/viewer/viewer.html:23-28`
```
23|  #status { position: absolute; left: 10px; bottom: 10px; z-index: 3; font-size: 12px; color: #9fb2bd; }
27|  button { padding: 7px 11px; border: 1px solid rgba(255, 255, 255, .2); border-radius: 8px;
28|           background: rgba(255, 255, 255, .08); color: inherit; cursor: pointer; }
```
On the page background the palette is fine (`#9fb2bd` on `#0c0e10` = 8.82:1; `#58dfa0` = 11.49:1; `#ffbd59` = 11.67:1; `#ff7373` = 7.32:1). But `#status` and the buttons sit **over arbitrary video pixels** with no backdrop; a light video frame drops `#9fb2bd` to roughly 2:1. 12 px status text is also small at widget scale, and long details overflow the viewport (no `max-width`). No visible focus ring for keyboard users.

**Recommendation:** in `src/viewer/viewer.html` `<style>`, replace lines 23-28 with:
```css
  #status { position: absolute; left: 10px; bottom: 10px; z-index: 3; font-size: 13px; color: #9fb2bd;
            background: rgba(12, 14, 16, .82); padding: 3px 8px; border-radius: 6px;
            max-width: calc(100% - 20px); }
  #status[data-state="live"] { color: #58dfa0; }
  #status[data-state="error"], #status[data-state="offline"] { color: #ff7373; }
  #status[data-state="stalled"], #status[data-state="reconnecting"], #status[data-state="connecting"] { color: #ffbd59; }
  button { padding: 7px 11px; border: 1px solid rgba(255, 255, 255, .2); border-radius: 8px;
           background: rgba(12, 14, 16, .82); color: inherit; cursor: pointer; }
  button:hover { background: rgba(12, 14, 16, .95); }
  button:focus-visible, input:focus-visible, select:focus-visible { outline: 2px solid #58dfa0; outline-offset: 2px; }
```
The HTML palette itself stays dark-only as permitted; these edits address backdrop contrast, text scale, and focus visibility. Run `./scripts/sync-viewer.sh` after editing `viewer.html`, `app.mjs`, or `client.mjs`.

---

## P3 — Nice-to-have

### F-17 — HTML `Reconnect` button is redundant and fails silently
**Where:** `src/viewer/viewer.html:38`, `src/viewer/app.mjs:100-105`
```
100|reconnectBtn.addEventListener('click', () => {
101|  if (!config.host) return;
102|  client.host = config.host;
103|  client.mode = config.mode;
104|  client.connect();
105|});
```
With auto-reconnect on and the switch owning on/off (OFF→ON is also a clean reconnect), a Reconnect button is a confusing third control; with no host it does nothing silently.

**Recommendation:** it disappears in embedded mode with F-07's `body.embedded .controls` rule. For the standalone viewer, change the empty-host branch to open the settings panel and show an error:
```js
reconnectBtn.addEventListener('click', () => {
  if (!config.host) {
    settingsPanel.hidden = false;
    setStatus('error', 'Set the printer IP first');
    return;
  }
  client.host = config.host;
  client.mode = config.mode;
  client.connect();
});
```

### F-18 — `main.qml` status strings are not localized
**Where:** `src/plasmoid/contents/ui/main.qml:93` (`text: "off"`)
Replaced by `i18n('Off')` via `stateLabel()` in the F-08 replacement.

### F-19 — Inconsistent `off` vs `idle` label between initial markup and state events
**Where:** `src/viewer/viewer.html:60` (`<div id="status" data-state="idle">off</div>`) vs `src/viewer/app.mjs:66-77` (state `idle` renders the word `idle` after the first toggle-off)
Fixed by `STATE_TEXT` in F-09 (`idle: 'off'`), with `data-state` now holding the raw state.

### F-20 — Project docs still prescribe removed Plasma 5 singletons
**Where:** `docs/spec/05-bridge-settings.md:57, 124, 135, 145, 151` and the phase 07 `CONTRIBUTING.md` template (`docs/spec/07-robustness-release.md:126-127`: "use Plasma theme values (`PlasmaCore.Theme`, `PlasmaCore.Units`)")
This is the likely origin of F-03 and will cause the same defect in every future contribution.

**Recommendation:** amend both docs to say "use `Kirigami.Theme` / `Kirigami.Units`" and update the phase 05 spec's QML block to the F-08 replacement. (Owner: coordinator/docs; out of my write scope.)

### F-21 — Debug access after embedded chrome is hidden
With F-07 the widget has no Debug button. The standalone viewer retains Debug + the log; the QML status detail (F-09) and the live detail (`app.mjs:114-119`, showing `KB/s · age · reconnects`) cover the user-facing diagnostics (R8). If in-widget debugging is needed later, add a contextual menu action that calls `webView.runJavaScript("document.getElementById('debug').hidden = false")` rather than resurrecting the top-right button row.

---

## Criterion-by-criterion summary

1. **Toggle & affordances:** the QML switch is unlabeled, overlaps the HTML checkbox, and (until F-04) does not reflect state at all; on `offline`/`error` it would misreport. Fixed by F-04, F-05, F-07, F-08, F-11.
2. **Status feedback:** QML bar dead (F-04), `offline` invisible (F-06), raw state text / technical detail / unactionable errors (F-09), `idle` vs `off` (F-19). Seven states become distinguishable by label + color + detail once F-08/F-09 land.
3. **Settings dialog:** module import broken (F-01), no schema/defaults (F-02), no IP validation (F-15), jargon explained (F-15); field order (IP → mode → auto-reconnect → fit) is correct.
4. **Resize/layout:** no minimum size (F-12); `object-fit` handles the video well at any size; HTML chrome overlap/clipping disappears in embedded mode (F-07), and narrow-window standalone CSS is in F-12.
5. **Theming:** every hardcoded QML color flagged (F-10: `main.qml:83, 91, 97`) with Kirigami tokens; removed singletons fixed (F-03). HTML palette contrast comments and fixes in F-16; contrast: `#9fb2bd` on `#0c0e10` = 8.82:1, but on 55% black over white ≈ 2.16:1 (QML bar before fix), and unbacked over bright video (HTML before fix).
6. **Dual-control consistency:** QML owns switch + status + Configure; HTML owns video only in embedded mode; standalone keeps its dev controls (F-07).
7. **Accessibility:** labeled switch, `Accessible.name`/description, `Qt.StrongFocus` (F-11); status text raised from smallestFont to defaultFont + elide (F-08, F-10); HTML status contrast/backdrop and `:focus-visible` (F-16).

## Overall verdict

**NO-SHIP** until F-01 through F-07 are fixed. The remaining P2 items are small but user-visible and should ship in the same round (F-08/F-09/F-13 matter most because they complete the state feedback the widget is built around). No changes were made outside this report; `src/`, `tests/`, `scripts/` untouched; no commit made.
