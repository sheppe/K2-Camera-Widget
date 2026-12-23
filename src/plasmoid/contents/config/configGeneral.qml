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
