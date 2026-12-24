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
