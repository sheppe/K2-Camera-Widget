# Contributing

## Development loop

1. Edit the viewer modules in `src/viewer/` (`app.mjs`, `client.mjs`,
   `signalling.mjs`, `telemetry.mjs`; `viewer.html` loads `app.mjs`).
2. `./scripts/sync-viewer.sh` — rebuilds the packaged single-file
   `src/plasmoid/contents/ui/viewer.html`. Run this after any viewer change and
   before installing or packaging; never edit the generated file by hand (it is
   gitignored).
3. `node --test tests/` — protocol-layer unit tests (19 tests; CI uses Node 22).
4. `qmllint src/plasmoid/contents/ui/main.qml src/plasmoid/contents/config/config.qml src/plasmoid/contents/config/configGeneral.qml` — QML lint.
5. `./scripts/install.sh` — rebuilds the viewer and installs or upgrades the
   widget with `kpackagetool6 --type Plasma/Applet`. Re-add the widget on the
   desktop if plasmashell cached the old package.

For viewer-only development, serve `src/viewer/` over HTTP and open
`viewer.html` in Chromium:

```bash
python3 -m http.server 8123 -d src/viewer
```

## Packaging and CI

`kpackagetool6 --pack` does not exist in kpackage 6.33+, so the release archive
is a plain zip with `metadata.json`, `contents/` and `LICENSE` at its root:

```bash
(cd src/plasmoid && zip -r ../../com.github.k2camerawidget.plasmoid metadata.json contents && zip -qj ../../com.github.k2camerawidget.plasmoid ../../LICENSE)
unzip -l com.github.k2camerawidget.plasmoid
```

CI (`.github/workflows/ci.yml`) runs on pushes to `main` and on pull requests:

- `js-tests`: `node --test tests/` on Node 22.
- `plasmoid`: in an Arch Linux container, `./scripts/sync-viewer.sh`, `qmllint`
  on the three QML files, then the package check above.

## Rules

- Conventional commits (`feat:`, `fix:`, `chore:`, `docs:`).
- Contributions are accepted under the project license, GPL-2.0-or-later:
  opening a pull request confirms you have the right to license your change
  under those terms. New source files should carry the two SPDX header lines
  used across the repository (REUSE style).
- PRs into `main`; CI must pass.
- Protocol facts belong in `docs/protocol.md`. The reference implementation
  (geckotdf/Creality-K2-Camera-Fix) is unlicensed: this repository's code is
  original — never copy from it.
- The viewer modules stay dependency-free ES modules so they run in Chromium and
  under `node --test` without a build toolchain. `./scripts/sync-viewer.sh`
  concatenates them in dependency order (`signalling` → `telemetry` → `client` →
  `app`); update its module list if you add a file.
- QML: no hardcoded colors — use `Kirigami.Theme` / `Kirigami.Units` (Plasma 6
  moved the Units/Theme singletons out of org.kde.plasma.core). The viewer's
  HTML palette is self-contained and dark-only.
- Settings live in `src/plasmoid/contents/config/main.xml` (group `General`:
  `printerIp`, `autoMode`, `autoReconnect`, `videoFit`); keep `main.xml`,
  `configGeneral.qml` and `main.qml` in sync.
- Never touch the printer: this project reads the camera over the LAN only.
