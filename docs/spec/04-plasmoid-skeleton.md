# Phase 04 — Plasmoid skeleton (installable empty widget)

**Context:** You are implementing the K2 Camera Widget. Repo root: `~/projects/K2-Camera-Widget`. Phases 01–03 are done. This phase makes the widget installable on this machine (KDE Plasma 6, Wayland) with a placeholder UI. It deliberately contains **no** WebEngine yet — phase 05 adds it. The point of this phase is to prove the packaging and the Wayland surface early.

## Dependencies

- `kpackagetool6` and `qmllint`. Check: `command -v kpackagetool6 qmllint`. If missing: `sudo pacman -S --needed kpackage qt6-declarative`.

## Files to create

### File 1: `src/plasmoid/metadata.json`

```json
{
  "KPlugin": {
    "Name": "K2 Camera Widget",
    "Description": "Live view of a Creality K2-series printer camera with an on/off toggle",
    "Icon": "camera-web",
    "Authors": [
      {
        "Name": "K2 Camera Widget contributors"
      }
    ],
    "Id": "com.github.k2camerawidget",
    "Version": "0.1.0",
    "License": "MIT",
    "Category": "Graphics"
  },
  "KPackageStructure": "Plasma/Applet",
  "X-Plasma-API": "declarativeappletscript",
  "X-Plasma-MainScript": "ui/main.qml"
}
```

### File 2: `src/plasmoid/contents/ui/main.qml`

```qml
import QtQuick
import org.kde.plasma.components as PlasmaComponents3
import org.kde.plasma.plasmoid

PlasmoidItem {
    preferredRepresentation: fullRepresentation

    fullRepresentation: Item {
        PlasmaComponents3.Label {
            anchors.centerIn: parent
            text: "K2 Camera Widget"
        }
    }
}
```

## Verification

**Step 1 — Lint**

```bash
cd ~/projects/K2-Camera-Widget
qmllint src/plasmoid/contents/ui/main.qml
```

Expected: no output (or only warnings), exit code 0.

**Step 2 — Install**

```bash
kpackagetool6 --type Plasma/Applet --install src/plasmoid
kpackagetool6 --type Plasma/Applet --list | grep k2camerawidget
```

Expected: `Successfully installed ... com.github.k2camerawidget`, and the `--list` line shows `com.github.k2camerawidget`.

**Step 3 — Desktop checks (manual, Wayland)**

1. Right-click the desktop → **Add Widgets…** → search "K2 Camera" → the widget appears in the list → click/drag to add it.
2. Right-click the desktop → **Enter Edit Mode** → drag the widget: it must snap to grid positions like core widgets.
3. Resize the widget (drag its handles): it must resize; the label stays centered.
4. Right-click the widget → **Remove** to remove it (you will re-add it in phase 05).
5. If the widget does not appear in Add Widgets: restart plasmashell with `systemctl --user restart plasma-plasmashell.service`, then repeat from step 1.

Expected: all steps work exactly like a built-in widget (e.g. the Notes widget).

**Step 4 — Commit**

```bash
git add src/plasmoid && git commit -m "feat: plasma widget skeleton (installable empty applet)"
```

## Definition of Done

- [ ] `qmllint` clean on main.qml
- [ ] `kpackagetool6 --list` shows `com.github.k2camerawidget`
- [ ] Widget adds, snaps in Edit Mode, and resizes like a core widget (verified on Wayland)
- [ ] Commit made with the exact message above

If anything differs from Expected: stop and report. Do not proceed.
