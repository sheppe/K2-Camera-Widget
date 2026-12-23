# Coding brief — application-tester — Round 3b: re-verify the consolidated fix round (P0s + UX F-01..F-17)

Repo: /home/sheppe/projects/K2-Camera-Widget   Branch: main

Goal: Independently verify the software-engineer's round-3fix work. The engineer re-derived viewer and widget files from the AMENDED specs: commits `f207f2a` (viewer UX round) and `f971cbc` (widget theming/schema/status bar). Verify against the current working tree and pin your verdict to the commit hashes you observe. You produce zero code.

## Task

### Check 1 — Spec fidelity (amended specs)

Extract fenced code blocks and difflib-diff (ignore trailing newline only):
- `docs/spec/03-viewer.md` blocks 1–3 → `src/viewer/client.mjs`, `src/viewer/app.mjs`, `src/viewer/viewer.html`.
- `docs/spec/05-bridge-settings.md` blocks 1–5 → `scripts/sync-viewer.sh`, `src/plasmoid/contents/ui/main.qml`, `src/plasmoid/contents/config/config.qml`, `src/plasmoid/contents/config/main.xml`, `src/plasmoid/contents/config/configGeneral.qml`.

### Check 2 — P0 closure (sync script)

1. Run `./scripts/sync-viewer.sh` twice → identical sha256, exit 0.
2. Extract the inline `<script type="module">` block byte-exactly and `/usr/bin/node --check` it → exit 0.
3. In the generated file assert: 0 occurrences of `import `, 0 of `src="app.mjs"`, 0 raw CR bytes, presence of `sdp.split('\r\n')` (backslashes preserved), presence of `class K2CameraClient`, `function encodeOffer` (no `export` prefix).
4. `git check-ignore src/plasmoid/contents/ui/viewer.html` → exits 0 (gitignored — P2 closed).

### Check 3 — UX closure (evidence each)

| Finding | Check |
|---|---|
| F-01 | `config.qml` line 1 = `import org.kde.plasma.configuration` |
| F-02 | `contents/config/main.xml` exists, is well-formed XML, declares printerIp/autoMode/autoReconnect/videoFit with defaults |
| F-03 | `grep -c "PlasmaCore" src/plasmoid/contents/ui/main.qml` → 0; `grep -c "Kirigami"` ≥ 1 |
| F-04 | app.mjs state listener calls `window.k2bridge?.viewerState(state, shownDetail)` |
| F-05 | `bridge.toggleRequested.connect(on => { if (on) start(); else stop(); })` present |
| F-06 | `_scheduleReconnect` contains `if (this.state !== 'offline')` guard |
| F-07 | app.mjs `document.body.classList.add('embedded')`; viewer.html `body.embedded` CSS rules present |
| F-08 | main.qml has `stateLabel`/`stateColor` functions, `Kirigami.Units.gridUnit` Layout mins, scrim Rectangle, `Accessible.name` on the Switch, no hardcoded hex/rgba colors (only `Qt.rgba(Kirigami.Theme.backgroundColor…)`) |
| F-09 | app.mjs has STATE_TEXT + friendlyDetail with the actionable rewrites |
| F-13 | configChanged handler compares oldHost AND oldMode, gated on ACTIVE_STATES |
| F-14 | viewer.html `#placeholder` div + CSS; app.mjs `placeholder.hidden` toggle |
| F-15 | configGeneral.qml has RegularExpressionValidator + helper Labels + new fit labels; viewer.html option texts match |
| F-16 | viewer.html status/button rules have backdrop background + focus-visible outline |

### Check 4 — Gates

- `/usr/bin/node --test tests/` → 15 pass, 0 fail, 0 skipped.
- `qmllint` on the three QML files → exit 0.
- `kpackagetool6 --type Plasma/Applet --list | grep k2camerawidget` → shows the ID.
- Installed package (`~/.local/share/plasma/plasmoids/com.github.k2camerawidget/`) file tree matches source (diff main.qml, config files, metadata.json, and the freshly generated viewer.html — note the installed viewer.html is only valid AFTER the engineer's upgrade ran; compare against the current source build).

## Definition of done

- `docs/goal/verification/round3fix-review.md` exists: one section per check, PASS/FAIL + quoted evidence, a closure table for the two P0s + P2 + F-01..F-17, and a final SHIP / NO-SHIP verdict with a numbered defect list (P0/P1/P2, file:line, description).

## Owned paths

- `docs/goal/verification/round3fix-review.md` only. Never touch `src/`, `tests/`, `scripts/`. Do NOT commit. Do NOT fix defects.

## Constraints

- No browser, no GUI, no printer, no package installs (the widget upgrade was already done by the engineer), no servers.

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
