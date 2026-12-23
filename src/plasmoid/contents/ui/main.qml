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
