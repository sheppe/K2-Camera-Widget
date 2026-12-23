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
        text: i18n("Auto detect works for most printers. Try Token if the feed won't start.")
        font: Kirigami.Theme.smallFont
        opacity: 0.7
        wrapMode: Text.Wrap
        Layout.maximumWidth: Kirigami.Units.gridUnit * 20
    }
    CheckBox {
        id: autoReconnectBox
        Kirigami.FormData.label: i18n("Auto-reconnect:")
        text: i18n("Recover automatically if the feed stalls or drops")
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
