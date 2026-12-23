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
