# Contributing

## Development loop

1. Edit `src/viewer/*` (dev form, multi-file ES modules).
2. `./scripts/sync-viewer.sh` — inline the modules into the packaged HTML.
3. `node --test tests/` — protocol layer unit tests.
4. `qmllint src/plasmoid/contents/ui/main.qml src/plasmoid/contents/config/*.qml` — QML sanity.
5. `./scripts/install.sh` — reinstall/upgrade the widget; re-add it on the desktop if needed.

## Rules

- Conventional commits (`feat:`, `fix:`, `chore:`, `docs:`).
- PRs into `main`; CI must pass.
- Clean-room constraint: the reference implementation (geckotdf/Creality-K2-Camera-Fix)
  is unlicensed. Record protocol facts in `docs/protocol.md`; never copy its code.
- QML: no hardcoded colors — use `Kirigami.Theme` / `Kirigami.Units` (Plasma 6 moved the
  Units/Theme singletons out of org.kde.plasma.core). The viewer's HTML palette is self-contained and dark-only.
- Never touch the printer: this project reads the camera over the LAN only.
