# Round 4 review — phases 06+07 verification and CI packaging fix

Reviewer: application-tester
Date: 2026-12-23
Repo: `/home/sheppe/projects/K2-Camera-Widget` (branch `main`)

Pinned state observed at review time:

- `HEAD` = `6b1ac3435f3e31e42ab503695ef00abb5bffe1a9` (`docs: round-4b complete, round-4 verification dispatched`)
- Phase 06 commit: `5324241783975c37ab2f0069bb73146992bc69ce` — `feat: firmware compatibility probe and validation matrix` (`docs/compat-matrix.md`, `src/viewer/client.mjs`, `src/viewer/telemetry.mjs`, `tests/signalling.test.mjs`)
- Phase 07 commit: `1c7057115f1d560b4eca160d690ec36154300a11` — `chore: CI, install script, contributor docs` (`.github/workflows/ci.yml`, `CONTRIBUTING.md`, `scripts/install.sh`)
- Round-4b commit: `bc1b676ce9e7181180309d0bc61351d4e3b8b754` — `fix: package check via zip (kpackagetool6 --pack removed in kpackage 6.33)` (`.github/workflows/ci.yml`)
- Amended spec 07: `c6a5e687e6e6107351a3cf3cce0be2dc770613c5` (`docs: round-4 rulings (zip packaging), spec 07 amendments, round-4b brief`)
- All three commits are ancestors of `HEAD` (`git merge-base --is-ancestor` → exit 0 each).
- Working tree: `git status --short` → ` M docs/goal/TEAM_LOG.md` only (pre-existing, outside this review's owned paths; not touched).
- `git diff --exit-code HEAD -- src tests scripts .github CONTRIBUTING.md docs/compat-matrix.md` → exit 0 (no uncommitted drift in any verified file).
- Generated `src/plasmoid/contents/ui/viewer.html` is gitignored (`.gitignore:7`) and was regenerated during this review.

Scope note: static and gate verification only — no browser, GUI, printer network calls, or package installs, per the round-4 constraints. Packaging was tested to a scratch path so the repo-root artifact was not overwritten.

---

## Check 1 — Phase 06 (spec fidelity + tests) — PASS

### 1.1 Spec block fidelity (`docs/spec/06-firmware-compat.md`)

Method: extracted fenced code blocks from the spec with `re.findall(r"```(\w*)\n(.*?)```", ..., re.S)` and compared against working-tree files (tail/containment checks for inserted blocks, `difflib.unified_diff` on mismatch).

```
spec06 blocks: [('js', 728), ('js', 53), ('js', 71), ('js', 513), ('js', 693), ('js', 233), ('markdown', 438), ('bash', 53), ('bash', 83), ('bash', 31), ('bash', 123)]

[06 Edit1] telemetry ends with spec block: True
[06 Edit2] import new present: True | old import absent: True
[06 Edit2] _getSession new present: True | old absent: True
[06 Edit3] tests ends with spec block: True
```

- `src/viewer/telemetry.mjs:74-93` ends with the spec's `fetchPrinterInfo(host, timeoutMs = 1500)` verbatim; the existing `formatHost` import at line 2 is untouched.
- `src/viewer/client.mjs:11` is `import { requestVideoToken, fetchPrinterInfo } from './telemetry.mjs';`; the old import is gone. `_getSession` at `src/viewer/client.mjs:159-173` matches the spec's replacement block verbatim (probe started before token request, `info.videoPort` fallback applied).
- `tests/signalling.test.mjs:116-121` carries the appended `import { fetchPrinterInfo } ...` line and `fetchPrinterInfo returns empty object when unreachable` test; the original import line at line 7 is unchanged.

### 1.2 `docs/compat-matrix.md`

```
table lines: 5
   | Date | Printer | Firmware version (/info) | Mode | Result | Notes |
   |---|---|---|---|---|---|
   |  |  |  | auto |  |  |
   |  |  |  | legacy |  |  |
   |  |  |  | token |  |  |
header cols: ['Date', 'Printer', 'Firmware version (/info)', 'Mode', 'Result', 'Notes']
data rows: 3 | modes: ['auto', 'legacy', 'token']
all non-mode cells empty: True
metadata line: ['Printer: F012 (K2 Pro) — firmware version 1.0.0 (`/info`)']
```

Diff vs spec File 4 block is limited to the inserted printer metadata line (`Printer: F012 (K2 Pro) — firmware version 1.0.0 (`/info`)`, `docs/compat-matrix.md:3`) plus the surrounding blank line; table structure and the two-line Result-values legend match the spec, and the three mode rows are empty as required by the round-4 brief.

### 1.3 Unit tests

```
$ /usr/bin/node --test tests/ ; echo "node test exit: $?"
...
✔ requestVideoToken rejects when the printer is unreachable (11.641825ms)
✔ fetchPrinterInfo returns empty object when unreachable (2.332423ms)
ℹ tests 16
ℹ suites 0
ℹ pass 16
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 89.078652
node test exit: 0
```

16 pass, 0 fail, 0 skipped (the `WebSocket`-gated test ran because Node v26.15.0 provides global `WebSocket`). `grep -c "^test(" tests/signalling.test.mjs` → 16.

---

## Check 2 — Phase 07 files (spec fidelity) — PASS

Method: same fenced-block extraction on `docs/spec/07-robustness-release.md` (blocks: 0–2 bash drills, 3 yaml, 4 bash, 5 markdown, 6–8 bash release steps) against the working tree.

```
lens: 1093 600 967 langs: yaml bash markdown

== ci.yml: exact=True modulo_trailing_nl=True
   actual_len=1093 spec_len=1093 actual_endswith_nl=True spec_endswith_nl=True
== install.sh: exact=True modulo_trailing_nl=True
   actual_len=600 spec_len=600 actual_endswith_nl=True spec_endswith_nl=True
== CONTRIBUTING.md: exact=True modulo_trailing_nl=True
   actual_len=967 spec_len=967 actual_endswith_nl=True spec_endswith_nl=True
```

Byte-exact equality (including trailing newline) for all three files against the amended spec 07 blocks; the amendment `c6a5e68` is reflected (pacman line ends `kpackage kirigami nodejs python3 git zip`; Package check step uses `(cd src/plasmoid && zip -r ../../com.github.k2camerawidget.plasmoid metadata.json contents)` + `unzip -l com.github.k2camerawidget.plasmoid`).

### 2.1 `.github/workflows/ci.yml` YAML parse

PyYAML 6.0.4 is present (`python3 -c "import yaml"` succeeded), so the file was parsed with `yaml.safe_load`:

```
top-level keys: ['name', True, 'jobs']
name: CI
trigger block: {'push': {'branches': ['main']}, 'pull_request': None}
jobs: ['js-tests', 'plasmoid']
  job js-tests: runs-on=ubuntu-latest container=None
    step: actions/checkout@v4
    step: actions/setup-node@v4
    step: node --test tests/
  job plasmoid: runs-on=ubuntu-latest container=archlinux:latest
    step: Install Plasma tooling
    step: actions/checkout@v4
    step: Build single-file viewer
    step: Lint QML
    step: Package check
```

Two jobs (`js-tests`, `plasmoid`), correct step names, triggers `push` on `main` + `pull_request`. Note: the `on` key surfaces as boolean `True` because PyYAML implements YAML 1.1 (where `on` is a boolean); GitHub Actions uses YAML 1.2 semantics where `on:` is the string trigger key. The file is byte-identical to the spec block and valid GitHub Actions YAML — no action needed.

### 2.2 `scripts/install.sh`

```
$ git ls-files -s scripts/install.sh scripts/sync-viewer.sh
100755 01a2b896b5e4d2b3703e063cedb8ae0c6a7aefcd 0	scripts/install.sh
100755 d2db158486e64ff14b08e2b5f3e98813d90d57dc 0	scripts/sync-viewer.sh
$ stat -c '%A %n' scripts/install.sh scripts/sync-viewer.sh
-rwxr-xr-x scripts/install.sh
-rwxr-xr-x scripts/sync-viewer.sh
```

Identical to spec block 2 (600 chars) and executable bit set both in the working tree (`-rwxr-xr-x`) and in the git index (`100755`).

### 2.3 `CONTRIBUTING.md`

Identical to spec block 3 (967 chars). Kirigami theming guidance confirmed present (`CONTRIBUTING.md:17-18`: "use `Kirigami.Theme` / `Kirigami.Units` (Plasma 6 moved the Units/Theme singletons out of org.kde.plasma.core)"), and no `PlasmaCore` imports are recommended anywhere in the file.

---

## Check 3 — Packaging (round 4b) — PASS

Scratch artifact path: `/home/sheppe/.hermes/profiles/application-tester/cache/scratch/k2camerawidget-test.plasmoid` (repo-root `com.github.k2camerawidget.plasmoid` left untouched — still 13702 bytes, mtime 2026-12-23 13:33:12, and its embedded `viewer.html` is byte-identical to the freshly generated one per `cmp` exit 0).

### 3.1 Sync viewer

```
$ ./scripts/sync-viewer.sh; echo "sync exit: $?"
wrote src/plasmoid/contents/ui/viewer.html (29039 bytes, 4 modules inlined)
sync exit: 0
```

### 3.2 Zip the package directory

```
$ (cd src/plasmoid && zip -r "$SCR/k2camerawidget-test.plasmoid" metadata.json contents); echo "zip exit: $?"
  adding: metadata.json (deflated 43%)
  adding: contents/ (stored 0%)
  adding: contents/ui/ (stored 0%)
  adding: contents/ui/main.qml (deflated 72%)
  adding: contents/ui/viewer.html (deflated 69%)
  adding: contents/assets/ (stored 0%)
  adding: contents/config/ (stored 0%)
  adding: contents/config/config.qml (deflated 31%)
  adding: contents/config/configGeneral.qml (deflated 63%)
  adding: contents/config/main.xml (deflated 60%)
zip exit: 0
```

### 3.3 Archive layout

```
$ unzip -l "$SCR/k2camerawidget-test.plasmoid"
Archive:  /home/sheppe/.hermes/profiles/application-tester/cache/scratch/k2camerawidget-test.plasmoid
  Length      Date    Time    Name
---------  ---------- -----   ----
      499  2026-12-23 13:08   metadata.json
        0  2026-12-23 13:08   contents/
        0  2026-12-23 13:08   contents/ui/
     5958  2026-12-23 13:25   contents/ui/main.qml
    29079  2026-12-23 13:34   contents/ui/viewer.html
        0  2026-12-23 11:18   contents/assets/
        0  2026-12-23 13:25   contents/config/
      172  2026-12-23 13:25   contents/config/config.qml
     1799  2026-12-23 13:25   contents/config/configGeneral.qml
      684  2026-12-23 13:25   contents/config/main.xml
---------                     -------
    38191                     10 files
```

`metadata.json` at the archive root; `contents/ui/{main.qml,viewer.html}` and `contents/config/{config.qml,configGeneral.qml,main.xml}` present (plus the empty `contents/assets/` directory from the source tree — harmless).

### 3.4 Inline module syntax check

Extracted the `<script type="module">` body from the generated `src/plasmoid/contents/ui/viewer.html` (regex `r'<script type="module">\n(.*)\n</script>'`, re.S) to scratch:

```
extracted 24791 chars to /home/sheppe/.hermes/profiles/application-tester/cache/scratch/inline-viewer.mjs
first line: // Pure protocol helpers for Creality K2 camera WebRTC signalling.
contains fetchPrinterInfo: True
contains leftover import/export: False
$ /usr/bin/node --check .../inline-viewer.mjs; echo "node --check exit: $?"
node --check exit: 0
```

### 3.5 Ignore checks

```
$ git check-ignore src/plasmoid/contents/ui/viewer.html; echo "ign-html exit: $?"
src/plasmoid/contents/ui/viewer.html
ign-html exit: 0
$ git check-ignore com.github.k2camerawidget.plasmoid; echo "ign-plasmoid exit: $?"
com.github.k2camerawidget.plasmoid
ign-plasmoid exit: 0
```

---

## Check 4 — Gates — PASS

- `/usr/bin/node --test tests/` → exit 0, 16 pass / 0 fail / 0 skipped (output quoted in 1.3).
- `qmllint` 1.0 on the three QML files:

```
$ qmllint src/plasmoid/contents/ui/main.qml src/plasmoid/contents/config/config.qml src/plasmoid/contents/config/configGeneral.qml; echo "qmllint exit: $?"
qmllint exit: 0
```

- `kpackagetool6 --type Plasma/Applet --list | grep -i k2camerawidget`:

```
$ kpackagetool6 --type Plasma/Applet --list 2>&1 | grep -i k2camerawidget; echo "grep exit: $?"
com.github.k2camerawidget
grep exit: 0
Listing KPackageType: Plasma/Applet in /home/sheppe/.local/share/plasma/plasmoids/
AndromedaLauncher
KdeControlStation
com.github.k2camerawidget
```

- `./scripts/install.sh` (idempotent sync + upgrade, allowed):

```
$ ./scripts/install.sh; echo "install exit: $?"
wrote src/plasmoid/contents/ui/viewer.html (29039 bytes, 4 modules inlined)
-> already installed, upgrading
Upgrading package from file: /home/sheppe/projects/K2-Camera-Widget/src/plasmoid
Successfully upgraded /home/sheppe/.local/share/plasma/plasmoids/com.github.k2camerawidget/

Done. Right-click the desktop -> Add Widgets -> 'K2 Camera Widget'.
Then right-click the widget -> Configure to set your printer's IP address.
install exit: 0
```

- Post-run working-tree check: `git status --short` → ` M docs/goal/TEAM_LOG.md` only (unchanged; sync/install wrote only the gitignored `viewer.html` and the user-local plasmoid install). `git diff --exit-code HEAD -- src tests scripts .github CONTRIBUTING.md docs/compat-matrix.md` → `DIFF_EXIT=0`.

---

## Final verdict — SHIP

All four checks PASS against the working tree at `HEAD` `6b1ac3435f3e31e42ab503695ef00abb5bffe1a9`, with the reviewed work pinned to `5324241` (phase 06), `1c70571` (phase 07), and `bc1b676` (round 4b packaging fix), against amended spec 07 at `c6a5e68`. Phase 06 edits and test append are verbatim against spec 06; phase 07 files (ci.yml, install.sh, CONTRIBUTING.md) are byte-identical to the amended spec 07 blocks; the zip-based packaging flow works end-to-end (sync → zip → layout → inline JS `node --check` → ignore checks); all gates pass (16/16 tests, `qmllint` exit 0, `kpackagetool6 --list` shows `com.github.k2camerawidget`, `install.sh` exit 0 with the Done instructions).

### Defect list

None.

- P0: 0
- P1: 0
- P2: 0

### Residual notes (non-blocking)

1. `docs/compat-matrix.md` mode rows remain empty (`Date`/`Printer`/`Firmware`/`Result`/`Notes` blank), which is exactly what the round-4 brief asked to confirm. However, spec 06's Definition of Done items 2–4 (widget reaches `live` in `auto` and `token` on the real printer, `legacy` fails loudly, matrix filled with per-mode results) are physical-printer validation steps and are **not** evidenced by this pass — they remain outstanding for a real-printer pass by the user/engineer. Not a code defect against the round-4 brief, but it must not be forgotten before tagging v0.1.0.
2. Phase 07 Part B release steps are not yet done: `git tag -l` is empty (no `v0.1.0`) and `git remote -v` is empty (no remote, so B3 push + GitHub release are pending). Outside the round-4 verification scope (the three commits under review), flagged for the orchestrator.
3. PyYAML 1.1 quirk: `yaml.safe_load` parses the workflow's `on:` key as boolean `True`. Expected behaviour for a YAML 1.1 parser; GitHub Actions reads it as the string trigger key and the file is byte-identical to the spec block — no action.
4. The repo-root `com.github.k2camerawidget.plasmoid` exists (13702 bytes, mtime 13:33:12, gitignored via `.gitignore:5`) and was not overwritten during this review; its embedded `viewer.html` is byte-identical to the freshly generated `src/plasmoid/contents/ui/viewer.html` (`cmp` exit 0), so the local release artifact is current with the sources at `HEAD`.
