# Phase 05 — Video in the widget: bridge, settings, toggle

**Context:** You are implementing the K2 Camera Widget. Repo root: `~/projects/K2-Camera-Widget`. Phases 01–04 are done: the widget installs and behaves natively; the standalone viewer works in a browser. This phase embeds the viewer inside the widget via QtWebEngine, adds the QML on/off toggle and status bar, the settings dialog, and the build step that inlines the viewer modules into a single packaged HTML file.

## Dependencies

- `qt6-webengine` and `qt6-webchannel` QML modules. Check: `pacman -Q qt6-webengine qt6-webchannel`. If missing: `sudo pacman -S --needed qt6-webengine qt6-webchannel`.

## Files to create

### File 1: `scripts/sync-viewer.sh`

```bash
#!/usr/bin/env bash
# Inline the viewer ES modules into one packaged viewer.html.
# The dev form (src/viewer/*) stays multi-file; the Plasmoid ships a single
# file because module scripts are blocked on qrc:/file:// origins in Chromium.
set -euo pipefail
cd "$(dirname "$0")/.."

SRC=src/viewer
OUT=src/plasmoid/contents/ui/viewer.html

python3 - "$SRC" "$OUT" <<'PY'
import pathlib
import re
import sys

src_dir = pathlib.Path(sys.argv[1])
out = pathlib.Path(sys.argv[2])

html = (src_dir / "viewer.html").read_text(encoding="utf-8")

# Concatenate the four modules into ONE module scope: strip every static
# import statement and the `export` keywords so the identifiers resolve
# locally. Dependency order matters: signalling -> telemetry -> client -> app.
modules = ["signalling.mjs", "telemetry.mjs", "client.mjs", "app.mjs"]
parts = []
for name in modules:
    source = (src_dir / name).read_text(encoding="utf-8")
    source = re.sub(r"^import[^;]*;\s*$", "", source, flags=re.M)
    source = re.sub(r"^export\s+", "", source, flags=re.M)
    parts.append(source.strip("\n"))
inline = '<script type="module">\n' + "\n\n".join(parts) + "\n</script>"

pattern = re.compile(r'<script type="module" src="app\.mjs"></script>')
# Callable replacement: the JS passes through VERBATIM. A plain string
# replacement would let re.subn unescape backslash sequences in the code
# (e.g. '\r\n' string literals -> raw CR/LF bytes) and corrupt it.
new_html, count = pattern.subn(lambda _match: inline, html)
if count != 1:
    sys.exit(f"expected exactly one module script tag, found {count}")

out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(new_html, encoding="utf-8")
print(f"wrote {out} ({len(new_html)} bytes, {len(modules)} modules inlined)")
PY
```

Then make it executable: `chmod +x scripts/sync-viewer.sh`

### File 2: `src/plasmoid/contents/ui/main.qml` (replaces the phase 04 version)

```qml
import QtQuick
import QtWebChannel
import QtWebEngine
import org.kde.plasma.components as PlasmaComponents3
import org.kde.plasma.core as PlasmaCore
import org.kde.plasma.plasmoid

PlasmoidItem {
    id: root
    preferredRepresentation: fullRepresentation

    function modeString() {
        const modes = ['auto', 'legacy', 'token']
        const index = plasmoid.configuration.autoMode
        return modes[index] || 'auto'
    }

    function currentConfig() {
        return {
            host: String(plasmoid.configuration.printerIp || '').trim(),
            mode: modeString(),
            autoReconnect: plasmoid.configuration.autoReconnect,
            videoFit: ['contain', 'cover'][plasmoid.configuration.videoFit] || 'contain'
        }
    }

    fullRepresentation: Item {
        anchors.fill: parent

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
                toggleSwitch.checked = (state === "live" || state === "connecting" ||
                                        state === "stalled" || state === "reconnecting")
                statusState.text = state
                statusDetail.text = String(detail || "")
                statusBar.visible = true
            }
        }

        PlasmaComponents3.Switch {
            id: toggleSwitch
            anchors.right: parent.right
            anchors.top: parent.top
            anchors.margins: PlasmaCore.Units.smallSpacing
            onToggled: bridge.toggleRequested(checked)
        }

        Rectangle {
            id: statusBar
            anchors.left: parent.left
            anchors.right: parent.right
            anchors.bottom: parent.bottom
            height: PlasmaCore.Units.gridUnit * 2
            color: Qt.rgba(0, 0, 0, 0.55)
            visible: false

            Row {
                anchors.centerIn: parent
                spacing: PlasmaCore.Units.smallSpacing
                PlasmaComponents3.Label {
                    id: statusState
                    color: "#e8ecef"
                    font.pointSize: PlasmaCore.Theme.smallestFont.pointSize
                    text: "off"
                }
                PlasmaComponents3.Label {
                    id: statusDetail
                    color: "#9fb2bd"
                    font.pointSize: PlasmaCore.Theme.smallestFont.pointSize
                    opacity: 0.85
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

### File 3: `src/plasmoid/contents/config/config.qml`

```qml
import org.kde.plasmaconfiguration

ConfigModel {
    ConfigCategory {
        name: i18n("General")
        icon: "configure"
        source: "configGeneral.qml"
    }
}
```

### File 4: `src/plasmoid/contents/config/configGeneral.qml`

```qml
import QtQuick
import QtQuick.Controls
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
    }
    ComboBox {
        id: autoModeField
        Kirigami.FormData.label: i18n("Connection mode:")
        model: [i18n("Auto detect"), i18n("Legacy (port 8000)"), i18n("Token (newer firmware)")]
    }
    CheckBox {
        id: autoReconnectBox
        Kirigami.FormData.label: i18n("Auto-reconnect:")
        text: i18n("Recover the feed if it stalls or drops")
    }
    ComboBox {
        id: videoFitField
        Kirigami.FormData.label: i18n("Video fit:")
        model: [i18n("Contain (letterbox)"), i18n("Cover (fill)")]
    }
}
```

## Verification

**Step 1 — Build the packaged viewer**

```bash
cd ~/projects/K2-Camera-Widget
./scripts/sync-viewer.sh
```

Expected: `wrote src/plasmoid/contents/ui/viewer.html (... bytes, 4 modules inlined)`. Confirm the output contains **no** `src="app.mjs"`, **no** `import ` statement, and **does** contain `function encodeOffer` and `class K2CameraClient`. Then prove the generated file parses: extract the inline `<script type="module">` block to a scratch file and run `/usr/bin/node --check` on it — must exit 0.

**Step 2 — Lint all QML**

```bash
qmllint src/plasmoid/contents/ui/main.qml src/plasmoid/contents/config/config.qml src/plasmoid/contents/config/configGeneral.qml
```

Expected: exit code 0, no errors.

**Step 3 — Reinstall and add the widget**

```bash
kpackagetool6 --type Plasma/Applet --upgrade src/plasmoid
```

Add the widget to the desktop again (Add Widgets → K2 Camera Widget).

**Step 4 — Configure and toggle (manual, against the real printer)**

1. Right-click the widget → **Configure K2 Camera Widget…** → enter the printer IP → OK. The widget must show the viewer with its status line (`off`) — no error about a missing bridge.
2. Flip the widget's switch ON. Expected: status bar shows `connecting` → `live` within ~2 s, with live video filling the widget.
3. Flip OFF. Expected: status bar shows `off`; video gone. (Printer-side stream stops — the viewer's internal debug log shows `state: idle` if you open it via the HTML Debug button.)
4. Flip ON again. Expected: clean reconnect.
5. Resize the widget: video letterboxes per the `videoFit` setting (default: contain).

**Step 5 — Commit**

```bash
git add scripts src/plasmoid && git commit -m "feat: widget video surface, QML toggle, and settings bridge"
```

## Definition of Done

- [ ] `sync-viewer.sh` produces the inlined single-file viewer
- [ ] `qmllint` clean on all three QML files
- [ ] Widget shows live video when toggled ON, fully disconnects when OFF, reconnects on the next ON
- [ ] Settings dialog (IP, mode, auto-reconnect, fit) persists and takes effect
- [ ] Commit made with the exact message above

If anything differs from Expected: stop and report. Do not proceed.
