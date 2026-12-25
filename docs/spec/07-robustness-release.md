# Phase 07 — Robustness soak tests, CI, packaging, release

**Context:** You are implementing the K2 Camera Widget. Repo root: `~/projects/K2-Camera-Widget`. Phases 01–06 are done and the widget works against the real printer. This phase proves the anti-freeze behavior over time, adds CI, the install script, contributor docs, and ships v0.1.0.

## Part A — Soak and drill (manual, against the real printer)

**A1 — 10-minute soak.** Widget ON with a live feed for 10 minutes (a running print is ideal but not required).

Expected: zero `stalled` / `reconnecting` events; the status line reads `live` with a steady byte rate for the whole duration.

Optional stronger test: 30-minute soak. Same expectation.

**A2 — Forced-stall drill (repeat of the phase 03 drill, in the widget).**

```bash
PRINTER_IP=192.168.1.50   # your printer's real IP
sudo iptables -I INPUT -p udp -s $PRINTER_IP -j DROP
```

Expected: status bar shows `stalled` → `reconnecting` within ~5 s. Then:

```bash
sudo iptables -D INPUT -p udp -s $PRINTER_IP -j DROP
```

Expected: `live` returns within ~10 s, no user interaction. Run the drill twice, at least one minute apart.

**A3 — Off-state check.** Toggle OFF, then confirm no lingering connections from the widget:

```bash
sudo ss -tunp | grep -E "$PRINTER_IP"
```

Expected: no output (all sessions closed). The widget status bar shows `off`.

## Files to create

### File 1: `.github/workflows/ci.yml`

```yaml
# SPDX-FileCopyrightText: 2026 K2 Camera Widget contributors
# SPDX-License-Identifier: GPL-2.0-or-later

name: CI

on:
  push:
    branches: [main]
  pull_request:

jobs:
  js-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: node --test tests/*.test.mjs

  plasmoid:
    runs-on: ubuntu-latest
    container: archlinux:latest
    steps:
      - name: Install Plasma tooling
        run: |
          pacman -Syu --noconfirm --needed \
            plasma-workspace qt6-declarative qt6-webengine qt6-webchannel \
            kpackage kirigami nodejs python3 git zip unzip
      - uses: actions/checkout@v4
      - name: Build single-file viewer
        run: ./scripts/sync-viewer.sh
      - name: Lint QML
        run: |
          /usr/lib/qt6/bin/qmllint src/plasmoid/contents/ui/main.qml \
                 src/plasmoid/contents/config/config.qml \
                 src/plasmoid/contents/config/configGeneral.qml
      - name: Package check
        run: |
          (cd src/plasmoid && zip -r ../../com.github.k2camerawidget.plasmoid metadata.json contents && zip -qj ../../com.github.k2camerawidget.plasmoid ../../LICENSE)
          unzip -l com.github.k2camerawidget.plasmoid
```

### File 2: `scripts/install.sh`

```bash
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
```

Make it executable: `chmod +x scripts/install.sh`

### File 3: `CONTRIBUTING.md`

```markdown
# Contributing

## Development loop

1. Edit `src/viewer/*` (dev form, multi-file ES modules).
2. `./scripts/sync-viewer.sh` — inline the modules into the packaged HTML.
3. `node --test tests/*.test.mjs` — protocol layer unit tests.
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
```

## Part B — Release v0.1.0

**B1 — Local release checks**

```bash
cd ~/projects/K2-Camera-Widget
node --test tests/*.test.mjs
./scripts/sync-viewer.sh
(cd src/plasmoid && zip -r ../../com.github.k2camerawidget.plasmoid metadata.json contents && zip -qj ../../com.github.k2camerawidget.plasmoid ../../LICENSE)
ls -la *.plasmoid
```

Expected: tests green; a `.plasmoid` package file exists in the repo root with `metadata.json` and `LICENSE` at the archive root (verify with `unzip -l`). Note: `kpackagetool6 --pack` no longer exists in kpackage 6.33+ — packaging is a plain zip of the package directory.

**B2 — Commit everything and tag**

```bash
git add -A
git commit -m "chore: CI, install script, contributor docs"
git tag -a v0.1.0 -m "K2 Camera Widget v0.1.0"
```

Expected: clean working tree after commit; `git tag` lists `v0.1.0`.

**B3 — Push and create the GitHub release**

```bash
git remote -v
# if no remote exists: create the repo on GitHub first, then:
#   git remote add origin git@github.com:<your-user>/K2-Camera-Widget.git
git push -u origin main
git push origin v0.1.0
```

Create a release for tag `v0.1.0` on GitHub and attach the `.plasmoid` file. Update `README.md` status section from "Planning" to point at the release. (KDE Store upload at store.kde.org is optional and manual.)

## Definition of Done

- [ ] 10-minute soak: zero stalls
- [ ] Two forced-stall drills: recovery within ~10 s, no interaction
- [ ] Off-state: no lingering connections (`ss` shows nothing)
- [ ] CI workflow committed; all jobs designed to run on push/PR
- [ ] `install.sh` installs/upgrades correctly
- [ ] Tag `v0.1.0` exists and release artifacts are ready

If anything differs from Expected: stop and report. Do not proceed.
