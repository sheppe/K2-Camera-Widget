# Coding brief — application-tester — Round 4: verify phases 06+07 and the CI packaging fix

Repo: /home/sheppe/projects/K2-Camera-Widget   Branch: main

Goal: Independently verify the software-engineer's round-4 and round-4b work. Commits to verify: `5324241` (firmware compatibility probe + validation matrix), `1c70571` (CI, install script, contributor docs), `bc1b676` (CI package check via zip). Pin your verdict to the hashes you observe. You produce zero code.

## Task

### Check 1 — Phase 06 (spec fidelity + tests)

1. Diff against `docs/spec/06-firmware-compat.md` edits: `src/viewer/telemetry.mjs` must end with the spec's `fetchPrinterInfo` function (compare the tail block); `src/viewer/client.mjs` import line and `_getSession` must match the spec's replacement blocks; `tests/signalling.test.mjs` must contain the appended `fetchPrinterInfo` test (16 tests total).
2. `docs/compat-matrix.md` exists, has the spec's table structure plus a printer metadata line (F012/K2 Pro, firmware 1.0.0 from `/info`), and the three mode rows still empty.
3. `/usr/bin/node --test tests/` → 16 pass, 0 fail, 0 skipped.

### Check 2 — Phase 07 files (spec fidelity)

1. `.github/workflows/ci.yml` vs the amended spec 07 block 1 (yaml): identical modulo trailing newline. Sanity: if `python3 -c "import yaml"` succeeds, parse it with yaml.safe_load and report; otherwise note YAML lib absent and check structure manually (two jobs, correct step names).
2. `scripts/install.sh` vs spec block 2: identical; executable bit set (`-rwxr-xr-x`).
3. `CONTRIBUTING.md` vs spec block 3: identical. Confirm it contains the Kirigami (not PlasmaCore) theming guidance.

### Check 3 — Packaging (round 4b)

1. `./scripts/sync-viewer.sh` → exit 0.
2. `(cd src/plasmoid && zip -r /tmp/k2camerawidget-test.plasmoid metadata.json contents)` → exit 0 (use a scratch path — do NOT overwrite the repo-root artifact).
3. `unzip -l /tmp/k2camerawidget-test.plasmoid` → metadata.json at archive root, contents/ tree with ui/{main.qml,viewer.html} and config/{config.qml,configGeneral.qml,main.xml}.
4. `/usr/bin/node --check` on the inline module extracted from the generated `src/plasmoid/contents/ui/viewer.html` → exit 0.
5. `git check-ignore src/plasmoid/contents/ui/viewer.html` → 0; `git check-ignore com.github.k2camerawidget.plasmoid` → 0.

### Check 4 — Gates

- `/usr/bin/node --test tests/` → 16 pass, 0 fail.
- `qmllint` on the three QML files → exit 0.
- `kpackagetool6 --type Plasma/Applet --list | grep k2camerawidget` → shows the ID.
- Run `./scripts/install.sh` → must exit 0 and print the Done instructions (it performs an idempotent sync + upgrade — allowed).

## Definition of done

- `docs/goal/verification/round4-review.md` exists: one section per check, PASS/FAIL + quoted evidence, final SHIP / NO-SHIP verdict with numbered defects (P0/P1/P2, file:line) if any.

## Owned paths

- `docs/goal/verification/round4-review.md` only. Never touch `src/`, `tests/`, `scripts/`, `.github/`. Do NOT commit. Do NOT fix defects.

## Constraints

- No browser, no GUI, no printer network calls beyond none, no new package installs.

## Standing orders (non-negotiable)

Your report is evidence, not opinion: every claim carries the command that produced it and its quoted output. Re-derive everything from the working tree; do not trust the implementer's summary.

## Report back

```
STATUS: DONE | PARTIAL | BLOCKED
SUMMARY: ...
FILES: ...
EVIDENCE: <commands run + quoted output>
QUESTIONS: ...
NEXT: ...
```
