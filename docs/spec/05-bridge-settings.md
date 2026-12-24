# Phase 05 — Video in the widget: bridge, settings, toggle

**Context:** You are implementing the K2 Camera Widget. Repo root: `~/projects/K2-Camera-Widget`. Phases 01–04 are done: the widget installs and behaves natively; the standalone viewer works in a browser. This phase embeds the viewer inside the widget via QtWebEngine, adds the QML on/off toggle and status bar, the settings dialog (with its KConfig schema), and the build step that inlines the viewer modules into a single packaged HTML file.

## Dependencies

- `qt6-webengine` and `qt6-webchannel` QML modules. Check: `pacman -Q qt6-webengine qt6-webchannel`. If missing: `sudo pacman -S --needed qt6-webengine qt6-webchannel`.

## Files to create

### File 1: `scripts/sync-viewer.sh`

```bash
#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 K2 Camera Widget contributors
# SPDX-License-Identifier: GPL-2.0-or-later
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
// SPDX-FileCopyrightText: 2026 K2 Camera Widget contributors
// SPDX-License-Identifier: GPL-2.0-or-later

import QtQuick
import QtQuick.Controls as QQC2
import QtQuick.Layouts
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
        case 'offline': return i18n('Offline — retrying')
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
        id: widgetView

        anchors.fill: parent
        Layout.minimumWidth: Kirigami.Units.gridUnit * 16
        Layout.minimumHeight: Kirigami.Units.gridUnit * 11
        Layout.preferredWidth: Kirigami.Units.gridUnit * 24
        Layout.preferredHeight: Kirigami.Units.gridUnit * 16

        property bool setupOpen: false

        // Defined here rather than on the root because webView is declared
        // inside this fullRepresentation component's id scope.
        function pushConfig() {
            if (webView.loading) return
            webView.runJavaScript('window.k2 && window.k2.setConfig(' + JSON.stringify(currentConfig()) + ')')
        }

        // Handle Escape at the fullRepresentation root so it still cancels
        // if focus has tabbed out of the overlay onto underlying controls.
        Keys.onEscapePressed: function (event) {
            if (!widgetView.setupOpen)
                return
            event.accepted = true
            widgetView.cancelSetup()
        }

        function openSetup() {
            setupField.text = String(plasmoid.configuration.printerIp || "")
            setupError.visible = false
            setupOpen = true
            setupField.forceActiveFocus()
        }

        function hideSetup() {
            setupOpen = false
            setupError.visible = false
            setupField.text = ""
        }

        function cancelSetup() {
            hideSetup()
            if (setupButton.visible) setupButton.forceActiveFocus()
        }

        function saveSetup() {
            const value = setupField.text.trim()
            if (!value) {
                setupError.visible = true
                setupField.forceActiveFocus()
                return
            }
            plasmoid.configuration.printerIp = value
            if (typeof plasmoid.configuration.writeConfig === "function") {
                plasmoid.configuration.writeConfig()
            }
            hideSetup()
        }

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

            // The page is a video surface: suppress WebEngine's own context
            // menu and open the widget's Configure dialog instead (Plasma's
            // applet context menu is not reachable from a WebEngineView).
            onContextMenuRequested: function (request) {
                request.accepted = true
                const configure = plasmoid.internalAction("configure")
                if (configure) configure.trigger()
            }

            onLoadingChanged: function (loadRequest) {
                if (loadRequest.status === WebEngineView.LoadSucceededStatus) {
                    // The viewer bootstraps from the widget: hide its standalone
                    // chrome and push the KConfig settings into the page.
                    webView.runJavaScript('document.body.classList.add("embedded"); window.k2 && window.k2.setConfig(' + JSON.stringify(currentConfig()) + ')')
                }
            }
        }

        Timer {
            interval: 1000
            running: true
            repeat: true
            onTriggered: {
                if (webView.loading) return
                webView.runJavaScript('window.k2 ? JSON.stringify(window.k2.getStatus()) : ""', function (result) {
                    if (!result) return
                    try {
                        const s = JSON.parse(result)
                        root.feedState = s.state || "idle"
                        const unconfigured = root.feedState === "idle" &&
                            !String(plasmoid.configuration.printerIp || "").trim()
                        statusDetail.text = String(s.detail || "") ||
                            (unconfigured ? i18n("Set printer IP to start") : "")
                        toggleSwitch.checked = (s.state === "connecting" || s.state === "live" ||
                                                s.state === "stalled" || s.state === "reconnecting" ||
                                                s.state === "offline")
                    } catch (e) {
                        // ignore a malformed poll result
                    }
                })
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
                onToggled: webView.runJavaScript('window.k2 && window.k2.setSwitch(' + (checked ? 'true' : 'false') + ')')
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
                width: parent.width - (setupButton.visible
                    ? setupButton.width + Kirigami.Units.smallSpacing * 3
                    : Kirigami.Units.smallSpacing * 2)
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

            PlasmaComponents3.ToolButton {
                id: setupButton
                anchors.right: parent.right
                anchors.verticalCenter: parent.verticalCenter
                anchors.rightMargin: Kirigami.Units.smallSpacing
                visible: !String(plasmoid.configuration.printerIp || "").trim()
                icon.name: "configure"
                text: i18n("Set IP…")
                display: QQC2.AbstractButton.TextBesideIcon
                onClicked: widgetView.openSetup()
                Accessible.name: i18n("Set printer IP address")
            }
        }

        // In-widget modal overlay. A QQC2.Dialog declared under the
        // PlasmoidItem root has no window to resolve (only fullRepresentation
        // is reparented into the containment), so it silently never opens.
        // This surface lives in the same item tree as the web view and
        // therefore renders and takes focus without any window lookup.
        FocusScope {
            id: setupOverlay
            anchors.fill: parent
            z: 100
            visible: widgetView.setupOpen
            focus: true

            onVisibleChanged: {
                if (visible)
                    setupField.forceActiveFocus()
            }

            Rectangle {
                anchors.fill: parent
                color: Qt.rgba(Kirigami.Theme.backgroundColor.r,
                               Kirigami.Theme.backgroundColor.g,
                               Kirigami.Theme.backgroundColor.b, 0.8)

                // Swallow pointer and wheel input so the widget beneath
                // stays inert while the entry surface is open.
                MouseArea {
                    anchors.fill: parent
                    acceptedButtons: Qt.AllButtons
                    hoverEnabled: true
                    onWheel: function (wheel) { wheel.accepted = true }
                }
            }

            Rectangle {
                id: setupCard
                anchors.centerIn: parent
                width: Math.min(parent.width - Kirigami.Units.gridUnit * 2,
                                Kirigami.Units.gridUnit * 22)
                height: setupLayout.implicitHeight + Kirigami.Units.largeSpacing * 2
                radius: Kirigami.Units.smallSpacing
                color: Kirigami.Theme.backgroundColor
                border.width: 1
                border.color: Qt.rgba(Kirigami.Theme.textColor.r,
                                      Kirigami.Theme.textColor.g,
                                      Kirigami.Theme.textColor.b, 0.25)

                ColumnLayout {
                    id: setupLayout
                    anchors.fill: parent
                    anchors.margins: Kirigami.Units.largeSpacing
                    spacing: Kirigami.Units.smallSpacing

                    PlasmaComponents3.Label {
                        Layout.fillWidth: true
                        text: i18n("Set Printer IP")
                        font.weight: Font.Bold
                    }

                    PlasmaComponents3.TextField {
                        id: setupField
                        Layout.fillWidth: true
                        placeholderText: i18n("e.g. 192.168.1.50")
                        validator: RegularExpressionValidator {
                            regularExpression: /^[0-9A-Za-z.:\-\[\]]*$/
                        }
                        Accessible.name: i18n("Printer IP address")
                        onAccepted: widgetView.saveSetup()
                        onTextEdited: setupError.visible = false
                    }

                    PlasmaComponents3.Label {
                        Layout.fillWidth: true
                        text: i18n("The printer's LAN address only — no http:// and no port.")
                        font.pointSize: Kirigami.Theme.smallFont.pointSize
                        opacity: 0.7
                        wrapMode: Text.Wrap
                    }

                    PlasmaComponents3.Label {
                        id: setupError
                        Layout.fillWidth: true
                        visible: false
                        text: i18n("Enter the printer's IP address.")
                        color: Kirigami.Theme.negativeTextColor
                        font.pointSize: Kirigami.Theme.smallFont.pointSize
                        wrapMode: Text.Wrap
                    }

                    RowLayout {
                        Layout.fillWidth: true
                        spacing: Kirigami.Units.smallSpacing

                        Item { Layout.fillWidth: true }

                        PlasmaComponents3.Button {
                            text: i18n("Cancel")
                            Accessible.name: i18n("Cancel setting printer IP")
                            onClicked: widgetView.cancelSetup()
                        }

                        PlasmaComponents3.Button {
                            text: i18n("Save")
                            Accessible.name: i18n("Save printer IP")
                            onClicked: widgetView.saveSetup()
                        }
                    }
                }
            }
        }

        // Push config changes from within this component so pushConfig()
        // can reach webView; root cannot see ids declared inside
        // fullRepresentation.
        Connections {
            target: plasmoid.configuration
            function onPrinterIpChanged() { widgetView.pushConfig() }
            function onAutoModeChanged() { widgetView.pushConfig() }
            function onAutoReconnectChanged() { widgetView.pushConfig() }
            function onVideoFitChanged() { widgetView.pushConfig() }
        }
    }
}
```

### File 3: `src/plasmoid/contents/config/config.qml`

```qml
// SPDX-FileCopyrightText: 2026 K2 Camera Widget contributors
// SPDX-License-Identifier: GPL-2.0-or-later

import org.kde.plasma.configuration

// source must be absolute: the shell's dialog resolves item.source against its
// own directory, not against this file.
ConfigModel {
    ConfigCategory {
        name: i18n("General")
        icon: "configure"
        source: Qt.resolvedUrl("configGeneral.qml")
    }
}
```

### File 4: `src/plasmoid/contents/config/main.xml`

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!-- SPDX-FileCopyrightText: 2026 K2 Camera Widget contributors -->
<!-- SPDX-License-Identifier: GPL-2.0-or-later -->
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

### File 5: `src/plasmoid/contents/config/configGeneral.qml`

```qml
// SPDX-FileCopyrightText: 2026 K2 Camera Widget contributors
// SPDX-License-Identifier: GPL-2.0-or-later

import QtQuick
import QtQuick.Controls as QQC2
import QtQuick.Layouts
import org.kde.kirigami as Kirigami
import org.kde.kcmutils as KCM

KCM.SimpleKCM {
    id: root

    property alias cfg_printerIp: printerIpField.text
    property alias cfg_autoMode: autoModeField.currentIndex
    property alias cfg_autoReconnect: autoReconnectBox.checked
    property alias cfg_videoFit: videoFitField.currentIndex

    Kirigami.FormLayout {
        QQC2.TextField {
            id: printerIpField
            Kirigami.FormData.label: i18n("Printer IP address:")
            placeholderText: i18n("e.g. 192.168.1.50")
            validator: RegularExpressionValidator {
                regularExpression: /^[0-9A-Za-z.:\-\[\]]*$/
            }
        }
        QQC2.Label {
            text: i18n("The printer's LAN address only — no http:// and no port.")
            font: Kirigami.Theme.smallFont
            opacity: 0.7
            wrapMode: Text.Wrap
            Layout.maximumWidth: Kirigami.Units.gridUnit * 20
        }
        QQC2.ComboBox {
            id: autoModeField
            Kirigami.FormData.label: i18n("Connection mode:")
            model: [
                i18n("Auto detect"),
                i18n("Legacy (port 8000)"),
                i18n("Token (newer firmware)")
            ]
        }
        QQC2.Label {
            text: i18n("Auto detect works for most printers. Try Token if the feed won't start.")
            font: Kirigami.Theme.smallFont
            opacity: 0.7
            wrapMode: Text.Wrap
            Layout.maximumWidth: Kirigami.Units.gridUnit * 20
        }
        QQC2.CheckBox {
            id: autoReconnectBox
            Kirigami.FormData.label: i18n("Auto-reconnect:")
            text: i18n("Recover automatically if the feed stalls or drops")
        }
        QQC2.ComboBox {
            id: videoFitField
            Kirigami.FormData.label: i18n("Video fit:")
            model: [
                i18n("Contain (letterbox — shows the whole frame)"),
                i18n("Cover (fills the widget — crops edges)")
            ]
        }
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

Expected: exit code 0, no errors. Also confirm `src/plasmoid/contents/config/main.xml` exists (the KConfig schema — XML, not linted by qmllint).

**Step 3 — Reinstall and add the widget**

```bash
kpackagetool6 --type Plasma/Applet --upgrade src/plasmoid
```

Add the widget to the desktop again (Add Widgets → K2 Camera Widget).

**Step 4 — Configure and toggle (manual, against the real printer)**

1. Right-click the widget → **Configure K2 Camera Widget…** → enter the printer IP → OK. The widget must show the viewer with its status line (`Off`) — no error about a missing bridge.
2. Flip the widget's switch ON. Expected: status bar shows `Connecting…` → `Live` within ~2 s, with live video filling the widget.
3. Flip OFF. Expected: status bar shows `Off`; video gone; placeholder "Camera off" visible.
4. Flip ON again. Expected: clean reconnect.
5. Resize the widget: video letterboxes per the `videoFit` setting (default: contain).

**Step 5 — Commit**

```bash
git add scripts src/plasmoid && git commit -m "feat: widget video surface, QML toggle, and settings bridge"
```

(Note: `src/plasmoid/contents/ui/viewer.html` is generated and gitignored — do not stage it.)

## Definition of Done

- [ ] `sync-viewer.sh` produces a generated file whose inline module passes `/usr/bin/node --check`
- [ ] `qmllint` clean on all three QML files; `main.xml` present
- [ ] Widget shows live video when toggled ON, fully disconnects when OFF, reconnects on the next ON
- [ ] Settings dialog (IP, mode, auto-reconnect, fit) persists and takes effect
- [ ] Commit made with the exact message above

If anything differs from Expected: stop and report. Do not proceed.
