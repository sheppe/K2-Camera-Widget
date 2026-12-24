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
