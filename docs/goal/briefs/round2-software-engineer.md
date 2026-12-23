# Coding brief — software-engineer — Round 2: phase-03 defect fixes (spec amended) + phases 04 and 05

Repo: /home/sheppe/projects/K2-Camera-Widget   Branch: main

Goal: Implement the K2 Camera Widget per docs/spec/. Your slice this round has three sequential parts. Do them in order and commit each before starting the next.

## Part 1 — Phase-03 defect fixes (spec was amended by the coordinator)

The application-tester found two defects (DEF-01: R5 pre-media failure cap bypassed on signalling/connection paths; DEF-02: R8 last-frame age not rendered). The coordinator amended `docs/spec/03-viewer.md` — the code blocks now contain a `K2TerminalError` class, offline-state classification in the catch block and `_onConnectionState`, and the age display in the status interval.

Re-derive the two changed files from the UPDATED spec, exactly as before:

1. Extract the fenced code blocks from `docs/spec/03-viewer.md` (block 1 ```js = `src/viewer/client.mjs`, block 2 ```js = `src/viewer/app.mjs`).
2. Write the files with exactly the block contents (plus a trailing newline). `viewer.html` is unchanged — do not touch it.
3. Verify equality yourself (difflib, ignoring only trailing newline) and report the check.
4. Run: `/usr/bin/node --test tests/` (use /usr/bin/node — the PATH node is v18) and `/usr/bin/node --check src/viewer/client.mjs && /usr/bin/node --check src/viewer/app.mjs`.
5. Commit with explicit paths:
   `git add src/viewer/client.mjs src/viewer/app.mjs && git commit -m "fix: pre-media failure cap semantics (terminal vs offline) and status line frame age"`

## Part 2 — Phase 04: Plasmoid skeleton

Implement `docs/spec/04-plasmoid-skeleton.md` exactly:

1. `src/plasmoid/metadata.json` (code block in the spec).
2. `src/plasmoid/contents/ui/main.qml` (code block in the spec).
3. `qmllint src/plasmoid/contents/ui/main.qml` — must exit 0. If `qmllint` is not on PATH, try `/usr/sbin/qmllint`. Do NOT install anything.
4. `kpackagetool6 --type Plasma/Applet --install src/plasmoid` then `kpackagetool6 --type Plasma/Applet --list | grep k2camerawidget` — must show `com.github.k2camerawidget`. If not on PATH, try `/usr/sbin/kpackagetool6`.
5. Commit with explicit paths:
   `git add src/plasmoid/metadata.json src/plasmoid/contents/ui/main.qml && git commit -m "feat: plasma widget skeleton (installable empty applet)"`
6. The manual desktop steps in the spec (Add Widgets, Edit Mode) are coordinator-gated — do NOT attempt them; just report the --list output.

## Part 3 — Phase 05: Video in the widget (bridge, settings, toggle)

Implement `docs/spec/05-bridge-settings.md` exactly:

1. `scripts/sync-viewer.sh` (code block), then `chmod +x scripts/sync-viewer.sh`.
2. `src/plasmoid/contents/ui/main.qml` — REPLACES the phase-04 version (the spec says so).
3. `src/plasmoid/contents/config/config.qml` and `src/plasmoid/contents/config/configGeneral.qml`.
4. Run `./scripts/sync-viewer.sh` — expected output line starts `wrote src/plasmoid/contents/ui/viewer.html`.
5. `qmllint` on all three QML files — must exit 0.
6. `kpackagetool6 --type Plasma/Applet --upgrade src/plasmoid` — must succeed; then `kpackagetool6 --type Plasma/Applet --list | grep k2camerawidget`.
7. Commit with explicit paths:
   `git add scripts/sync-viewer.sh src/plasmoid/contents/ui/main.qml src/plasmoid/contents/config/config.qml src/plasmoid/contents/config/configGeneral.qml && git commit -m "feat: widget video surface, QML toggle, and settings bridge"`
   (src/plasmoid/contents/ui/viewer.html is generated output — leave it untracked unless the spec says otherwise.)
8. The manual Configure/toggle/resize steps are coordinator-gated — do NOT attempt them.

## Owned paths

- Part 1: `src/viewer/client.mjs`, `src/viewer/app.mjs` only.
- Part 2/3: `src/plasmoid/` (new files listed above), `scripts/sync-viewer.sh`.
- Never touch: `tests/`, `docs/`, `.github/`, `src/viewer/viewer.html`, `src/viewer/signalling.mjs`, `src/viewer/telemetry.mjs`.

## Constraints

- No browser, no GUI interaction, no printer connection, no package installation, no `git add -A`.
- If a spec block does not match what you expect on disk, STOP and put it in QUESTIONS.
- Three commits total, explicit paths, exact messages.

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
