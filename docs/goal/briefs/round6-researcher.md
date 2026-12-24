# Research brief — plasmoid dialog doesn't open

Question: In a Plasma 6.8.4 `PlasmoidItem` widget, why does a `QQC2.Dialog` declared as a direct child of the `PlasmoidItem` root fail to appear when `.open()` is called from a button inside `fullRepresentation` — and what is the correct, reliable pattern to show a small modal input dialog from the widget?

Why: The K2 Camera Widget's only in-widget settings entry ("Set IP…" button, the workaround for a broken applet-settings dialog) does nothing when clicked. We must fix it before the widget is usable.

Repo: /home/sheppe/projects/K2-Camera-Widget  (commit 4ece8c5, branch main)
Read first: `src/plasmoid/contents/ui/main.qml` — note where `setupDialog` (a `QQC2.Dialog`) is declared relative to `fullRepresentation`, the button that calls `setupDialog.open()`, and the imports.

Environment: Plasma 6.8.4 (plasma-desktop/workspace 6.8.4-1.1), Qt 6.12.1 (qt6-declarative), Kirigami 6.33.0, qt6-webengine 6.140. Arch/CachyOS, Wayland. No GUI for you to click: work from source, the installed QML libraries on disk, the journal, and the web.

## What to determine
1. Root cause: does the dialog fail because a Popup's window resolution needs its `parent` item to be in a composed window/scene, and the `PlasmoidItem` root is not (only `fullRepresentation` is reparented into the containment)? Or something else (dialog size 0, `open()` throwing silently, Popup blocked in the context, import problem)? Check the journal for warnings: `journalctl --user _COMM=plasmashell --since "3 days ago" --no-pager | grep -iE "dialog|popup|window|setupDialog|k2" | tail -40` (the user clicked the button around 2026-12-23 16:xx–17:xx). Read the installed Qt Quick Controls sources for Popup/Dialog (`/usr/lib/qt6/qml/QtQuick/Controls/...`, e.g. Dialog.qml, Popup.qml) and find where/how the popup's window is resolved and when open() no-ops.
2. The fix pattern: what do stock Plasma 6 widgets do to show dialogs/popups from an applet? Look for real examples on this machine under `/usr/share/plasma` and `/usr/lib/qt6/qml/org/kde/plasma` (buttons that open `QQC2.Dialog`/`Kirigami.Dialog`/overlay). Confirm exact shape needed: dialog declared inside `fullRepresentation`? `parent:` set explicitly? Kirigami.Dialog? A plain in-widget overlay Item (no separate window at all) — is that the most robust given an applet cannot rely on window handling?
3. Whether `QQC2.Dialog` with custom `contentItem` + `standardButtons` works inside applets at all on this stack, or whether a specific alternative (Kirigami.Dialog, overlay panel) is the established solution.
4. Check if a `PlasmoidItem` root child dialog is a known pitfall: search Qt docs/bug tracker/KDE bugs for "QQC2 Dialog plasmoid not showing", "Popup not shown plasmoid", "Dialog declarativeappletscript" etc. Cite versions.

## Deliverable
Write the memo to: `docs/research/plasmoid-dialog.md` — create `docs/research/` if missing. Write the file EARLY (skeleton bottom line after first evidence), then refine in place.

## Format (for another agent — dense, structured, no fluff)
- Bottom line: 2–4 sentences (root cause + recommended fix pattern).
- Findings: bullets, each with evidence (file:line quotes from installed libraries/journal, or URL + version/date).
- Recommended fix: the exact QML pattern (code shape) to use in main.qml, and what to avoid.
- Uncertainty: labelled.
- Sources: list.

## Constraints
- Static/research only. Do NOT modify `src/`, `tests/`, `scripts/`. Do NOT commit. Do NOT restart plasmashell or any GUI process; do not run pkill.
- ≤ 25 tool calls. Be decisive; don't boil the ocean.
