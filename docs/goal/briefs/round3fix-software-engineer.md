# Coding brief — software-engineer — Round 3fix: consolidated UX + sync-script fixes (specs amended)

Repo: /home/sheppe/projects/K2-Camera-Widget   Branch: main

Context: Round 3 reviews found (a) two P0s in the phase-05 sync script (re.subn escape corruption + import/export collisions) and (b) UX defects F-01…F-17 in the viewer and widget surfaces. The coordinator has amended `docs/spec/03-viewer.md` and `docs/spec/05-bridge-settings.md` to include all fixes. Your job: re-derive every listed file from the AMENDED spec blocks, exactly as in earlier rounds, then verify, reinstall, and commit. Do not modify any file not listed. Do not touch docs/.

## Part 1 — Viewer files from amended spec 03

Re-derive from `docs/spec/03-viewer.md` (block order: 1 = client.mjs, 2 = app.mjs, 3 = viewer.html):

1. `src/viewer/client.mjs` — includes the `_scheduleReconnect` offline-preserve guard.
2. `src/viewer/app.mjs` — includes STATE_TEXT/friendlyDetail/setStatus, the state listener that forwards `viewerState` to the bridge and toggles the placeholder, the `start()`/`stop()` bridge wiring, the embedded class, the mode-change reconnect, ACTIVE_STATES.
3. `src/viewer/viewer.html` — includes placeholder div, embedded-mode CSS, contrast/focus styles, helper copy.

Verify: difflib equality vs the spec blocks (ignore trailing newline only); `/usr/bin/node --check` on client.mjs + app.mjs; `/usr/bin/node --test tests/` → 15 pass 0 fail.

Commit 1 (explicit paths, exact message):
`git add src/viewer/client.mjs src/viewer/app.mjs src/viewer/viewer.html && git commit -m "fix: viewer UX round — state bridge, friendly status, embedded chrome, placeholder"`

## Part 2 — Widget files from amended spec 05

Re-derive from `docs/spec/05-bridge-settings.md` (block order: 1 = sync-viewer.sh, 2 = main.qml, 3 = config.qml, 4 = main.xml, 5 = configGeneral.qml):

1. `scripts/sync-viewer.sh` (amended: lambda replacement + import/export stripping), then `chmod +x scripts/sync-viewer.sh`.
2. `src/plasmoid/contents/ui/main.qml` (Kirigami theming, state-aware status bar, labeled/scrimmed switch, Layout min sizes).
3. `src/plasmoid/contents/config/config.qml` (import `org.kde.plasma.configuration`).
4. `src/plasmoid/contents/config/main.xml` (NEW file — KConfig XT schema).
5. `src/plasmoid/contents/config/configGeneral.qml` (validator, helper copy, fit labels).

Verify in order:
- `./scripts/sync-viewer.sh` → `wrote ... 4 modules inlined`; then extract the inline `<script type="module">` block to a scratch file and `/usr/bin/node --check` it → exit 0. Also confirm the generated file contains no `import ` statement and no `src="app.mjs"`.
- `qmllint src/plasmoid/contents/ui/main.qml src/plasmoid/contents/config/config.qml src/plasmoid/contents/config/configGeneral.qml` → exit 0 (qmllint may be at /usr/sbin/qmllint).
- `kpackagetool6 --type Plasma/Applet --upgrade src/plasmoid` → `Successfully upgraded` (may be at /usr/sbin/kpackagetool6).
- `kpackagetool6 --type Plasma/Applet --list | grep k2camerawidget` → shows the ID.

Commit 2 (explicit paths, exact message — the generated viewer.html is gitignored, do NOT stage it):
`git add scripts/sync-viewer.sh src/plasmoid/contents/ui/main.qml src/plasmoid/contents/config/config.qml src/plasmoid/contents/config/main.xml src/plasmoid/contents/config/configGeneral.qml && git commit -m "fix: widget theming, config schema, and state-aware status bar"`

## Constraints

- `/usr/bin/node` for tests/checks. No GUI, no browser, no printer, no installs beyond the widget upgrade above, no `git add -A`.
- If any spec block does not match what you expect on disk, STOP and report in QUESTIONS.
- Two commits total, exact messages, explicit paths.

## Standing orders (non-negotiable)

Produce well-written, robust, and SECURE code.

- Well-written: idiomatic, consistent with the repo's style; names say what things are; small cohesive units; no dead code; comments explain why.
- Robust: validate every input; handle errors, edge cases and partial failure; no silent failures; clean up resources; include a test that would fail if the change regressed.
- SECURE: treat all input as hostile; no secrets in code, logs or commits; least privilege; safe defaults; minimal, vetted dependencies.

Iterate on the code to produce the best possible result: review your own diff as a hostile reviewer, fix every weakness you find, re-run the tests, then review again — repeat until a full pass finds nothing material left to improve. Report what each pass changed.

## Report back

```
STATUS: DONE | PARTIAL | BLOCKED
SUMMARY: ...
FILES: ...
EVIDENCE: <commands run + quoted output, per part>
QUESTIONS: ...
NEXT: ...
```

Ask questions in QUESTIONS rather than guessing.
