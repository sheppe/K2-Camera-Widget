#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 K2 Camera Widget contributors
# SPDX-License-Identifier: GPL-2.0-or-later
# Install (or upgrade) the K2 Camera Widget plasmoid.
set -euo pipefail
cd "$(dirname "$0")/.."

PLUGIN_ID="com.github.k2camerawidget"

./scripts/sync-viewer.sh

if kpackagetool6 --type Plasma/Applet --list 2>/dev/null | grep -q "$PLUGIN_ID"; then
  echo "-> already installed, upgrading"
  kpackagetool6 --type Plasma/Applet --upgrade src/plasmoid
else
  kpackagetool6 --type Plasma/Applet --install src/plasmoid
fi

echo
echo "Done. Right-click the desktop -> Add Widgets -> 'K2 Camera Widget'."
echo "Then right-click the widget -> Configure to set your printer's IP address."
