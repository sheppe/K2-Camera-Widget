# Research memo — QQC2.Dialog under PlasmoidItem root doesn't open

Date: 2026-12-24
Scope: K2 Camera Widget, commit 4ece8c5 (`src/plasmoid/contents/ui/main.qml`), later fix 3e48b14.
Stack: Plasma 6.8.4 (plasma-desktop/workspace 6.8.4-1.1), Qt 6.12.1 (qt6-declarative), Kirigami 6.33.0, qqc2-desktop-style 6.33.0, libplasma 6.8.4-1.1, Wayland/CachyOS.

## Bottom line

The failure mechanism for a `QQC2.Dialog` declared as a direct child of the `PlasmoidItem` root is real and silent: the popup's window is resolved only through its `parentItem`, and `QQuickPopup::setVisible()` returns early with no warning when that parent's `window` is null. That happens in panel applets (only the representations are reparented into the panel/AppletPopup window) and any time the applet root is not itself in a composed scene. Recommended pattern: keep the input UI as an in-widget overlay inside `fullRepresentation` (no separate window), which is what commit 3e48b14 does; if a real `QQC2.Dialog`/`Kirigami.PromptDialog` is required, declare it inside `fullRepresentation`, never under the `PlasmoidItem` root. Caveat: on the desktop containment this machine's sources show the applet root IS parented into the desktop window, and a Qt 6.12.1 offscreen harness with the org.kde.desktop style opens the root-child dialog fine — so the "no window" cause is proven for panel/non-composed applets but does not by itself explain the owner's desktop click; that residual is unresolved (see Uncertainty).

## Findings

- Code under test (`main.qml` at 4ece8c5): imports lines 1–7; `PlasmoidItem { id: root` line 9; `fullRepresentation: Item {` line 59; `onClicked: setupDialog.open()` line 189; `QQC2.Dialog { id: setupDialog` lines 195–237 declared as a sibling of `fullRepresentation` directly under the `PlasmoidItem` root (`fullRepresentation` closes line 193). `modal: true`, `standardButtons: Ok|Cancel`, `contentItem: ColumnLayout`, width/height set.

- Qt 6.12.1 `qquickpopup.cpp` (installed qt6-declarative 6.12.1; fetched from qt/qtdeclarative 6.12):
  - `void QQuickPopup::open() { setVisible(true); }` (qquickpopup.cpp:1589).
  - `QQuickPopup::setVisible(bool)` (qquickpopup.cpp:2673): `if (!d->complete || (visible && !d->window)) { d->visible = visible; return; }` — silent early return when the popup's cached window is null; no warning. Next: `if (visible && !parentItem()) { qmlWarning(this) << "cannot show popup: parent is null"; return; }`.
  - `QQuickPopup::componentComplete()` (qquickpopup.cpp:3280): `if (!parentItem()) resetParentItem();` → `setParentItem(findParentItem())` (2381); `findParentItem()` (488) walks QObject parents for the first `QQuickItem`. For a root-child Dialog that is the `PlasmoidItem` root (`AppletQuickItem : public QQuickItem`, libplasma 6.8.4 appletquickitem.h:37).
  - `QQuickPopup::setParentItem()` (2346–2377): connects `parent->windowChanged` → `QQuickPopupPrivate::setWindow`, and `d->setWindow(parent ? parent->window() : nullptr)`. So popup window = parentItem's window, at set time and on change.
  - `QQuickPopupPrivate::setWindow()` (1205): `if (complete && visible && window) openPopup(this);` — an `open()` attempted before the parent got a window is remembered and fires when the window appears.
  - `QQuickPopupPrivate::prepareEnterTransition()` (~line 825): `if (!window) { qmlWarning(q) << "cannot find any window to open popup in."; return false; }` — normally unreachable from `open()` because `setVisible` already returned.
  - Default `popupType` is Item (harness printed popupType=0; docs in qquickpopup.cpp:3153–3190: "The default value is usually Popup.Item").

- KDE Control style: `/usr/lib/qt6/qml/org/kde/desktop/Dialog.qml` (qqc2-desktop-style 6.33.0) is `T.Dialog { parent: QQC2.Overlay.overlay; anchors.centerIn: QQC2.Overlay.overlay; z: Kirigami.OverlayZStacking.z ... }`. `Overlay.overlay` comes from `QQuickOverlayAttached` (qquickoverlay.cpp:1025 + ctor ~995): attaches to the popup, tracks `popup->windowChanged`, and returns null when the popup is not in a window ("When attached to an item or a popup, the value is null if the item or popup is not in a window", qquickoverlay.cpp docs). The binding re-evaluates when the popup's window appears; in the harness the dialog's parent ended up as `QQuickOverlay`.

- Why the root is not composed in a panel: `/usr/share/plasma/shells/org.kde.plasma.desktop/contents/applet/CompactApplet.qml` — line 38 `compactRepresentation.parent = compactRepresentationParent;` (panel window) and line 48 `fullRepresentation.parent = appletParent;` (inside `PlasmaCore.AppletPopup` at line 183). Only the representation items are inserted; the `plasmoidItem` (`AppletQuickItem`) root is never parented into a window on that path. In libplasma 6.8.4, `createCompactRepresentationItem` parents the compact item to `q`, and the full branch of `compactRepresentationCheck` does `item->setParentItem(q); anchorsFillParent(item, q)` — representations live under the root, so the root is the popup's parent and its window is the only thing that matters.

- Desktop containment (where the owner's applet actually is): `~/.config/plasma-org.kde.plasma.desktop-appletsrc` `[Containments][43]` plugin=org.kde.plasma.folder, `[Containments][43][Applets][55]` plugin=com.github.k2camerawidget, geometry Applet-55:1280,720,432,288 on 2560x1440. `/usr/share/plasma/plasmoids/org.kde.plasma.folder/metadata.json` has `"X-Plasma-RootPath": "org.kde.desktopcontainment"`; desktopcontainment `contents/ui/main.qml:292–323` hosts applets in `ContainmentLayoutManager.AppletsLayout` with `BasicAppletContainer`. In plasma-workspace Plasma/6.8 branch, `AppletsLayout::createContainerForApplet` does `container->setContentItem(appletItem)` and `ItemContainer::setContentItem` (components/containmentlayoutmanager/itemcontainer.cpp:717–724) does `item->setParentItem(this)`. So on the desktop the applet root IS in the containment window — the "root has no window" cause should NOT apply there.

- Offscreen harness (Qt 6.12.1, `QT_QPA_PLATFORM=offscreen`, `QT_QUICK_CONTROLS_STYLE=org.kde.desktop`, `/usr/lib/qt6/bin/qml`; `console.log` lands in `journalctl --user _COMM=qml`):
  - Dialog declared inside a root Item created via `Component.createObject(null)` (root not in a window): parent = root Item; `dlg.open()` → `visible=false opened=false`, NO warning (matches the silent branch).
  - After `root.parent = holder` (root enters a window): the earlier open fired automatically (`aboutToShow`, `onOpened`), visible=true opened=true, `dlg.parent = QQuickOverlay`.
  - Dialog child of a root already in a window: `dlg.parent = QQuickOverlay`, `dlg.open()` → aboutToShow → onOpened, visible=true opened=true, popupType=0 (Item).
  → A root-child QQC2.Dialog DOES open when the root is in a window with this stack.

- Journal: no popup/dialog warnings at all from plasmashell since 2026-12-23 (only KPackageStructure, PageRow TypeErrors, PlasmaQuick::Dialog "Member visible overrides" startup note). Silence is consistent with the silent `!d->window` branch, with "onClicked never fired", or with an offscreen popup; it is NOT consistent with `parentItem == null` (that path logs "cannot show popup: parent is null"). Note the owner's desktop widget was re-added around 07:18–07:34 today (appletsrc mtime 07:34:12; main.qml installed 07:18 then upgraded 07:32:45 to the overlay version 3e48b14; plasmashell restarted 07:34:02, pid 43326). Brief's "clicked around Dec 23 16:xx" does not line up with these commit/journal timestamps (no plasmashell running 16:00–18:00 Dec 23), so treat the click time as approximate.

- Stock patterns: `/usr/share/plasma/plasmoids/org.kde.kdeconnect/contents/ui/DeviceDelegate.qml:84` declares `Kirigami.PromptDialog` inside the applet's item tree (delegate inside ListView) and opens it from a menu item at line 112 (`onClicked: fileDialog.open()`); `ConfigIcons.qml:102` `iconDialog.open()` (dialog declared inside that page). No stock plasmoid declares a QQC2/Kirigami dialog as a direct child of the `PlasmoidItem` root.

## Recommended fix

1. Preferred (already landed in 3e48b14): in-widget modal overlay inside `fullRepresentation` (FocusScope + scrim MouseArea + centered card; `visible: setupOpen`, `z` above WebEngineView; save via `plasmoid.configuration.printerIp = ...; writeConfig()`). No Popup, no window resolution; works on desktop containment, panel popup and compact.
2. If a real dialog is ever needed: declare `QQC2.Dialog` (or `Kirigami.PromptDialog`) INSIDE the `fullRepresentation: Item { ... }` block so its `parentItem` is the representation item that is always placed in the active window; do not set `parent` manually (the KDE style binds `parent: Overlay.overlay` itself). Give it explicit width/height.
3. Avoid: any `Popup`/`Dialog` as a direct child of the `PlasmoidItem` root (silent no-op when root is not in a window, e.g. panel applets); relying on `open()` to log anything; assuming `visible` proves it's open without a window.

## Uncertainty

- UNRESOLVED: why the root-child dialog showed nothing for the owner while the widget was on the desktop containment, where the root should be in the window and the harness says it opens. Candidates not ruled out: click handler not firing (no journal trace either way), the widget being in a panel at the time of the click, or a Plasma-6.8-desktop-specific difference in window/overlay handling that the offscreen harness cannot reproduce. The overlay fix is robust regardless.
- The overlay version (3e48b14) was installed at 07:32:45 and plasmashell restarted 07:34:02; no live confirmation of the overlay yet in the journal.
- Side observation (not part of this bug): root-level `pushConfig()` in `main.qml` references `webView`, an id declared inside the `fullRepresentation` Component; id scoping may make that a ReferenceError when called from root-level `Connections`.

## Sources

- `/home/sheppe/projects/K2-Camera-Widget/src/plasmoid/contents/ui/main.qml` (4ece8c5); `docs/goal/STATE.md`, `docs/goal/TEAM_LOG.md`; git 3e48b14.
- Qt 6.12.1 `qquickpopup.cpp` / `qquickoverlay.cpp` / `qquickpopup_p.h` (raw.githubusercontent.com/qt/qtdeclarative/6.12/src/quicktemplates/), downloaded to `~/.hermes/profiles/researcher/cache/scratch/qtsrc/`.
- `/usr/lib/qt6/qml/org/kde/desktop/Dialog.qml` (qqc2-desktop-style 6.33.0); `/usr/lib/qt6/qml/QtQuick/Controls/Basic/Dialog.qml`.
- `/usr/share/plasma/shells/org.kde.plasma.desktop/contents/applet/CompactApplet.qml`; `/usr/share/plasma/plasmoids/org.kde.desktopcontainment/contents/ui/main.qml`; `/usr/share/plasma/plasmoids/org.kde.plasma.folder/metadata.json`.
- plasma-workspace Plasma/6.8 `components/containmentlayoutmanager/{appletcontainer,itemcontainer,appletslayout}.cpp` (invent.kde.org / lxr.kde.org); libplasma 6.8.4 `appletquickitem.h`/`.cpp`.
- Harness files: `~/.hermes/profiles/researcher/cache/scratch/qtsrc/harness1.qml`, `harness2.qml`; results in `journalctl --user _COMM=qml` 07:36:42–43.
