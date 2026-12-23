# Coding brief — application-tester — Round 3: re-verify phase-03 fix + verify phases 04 and 05

Repo: /home/sheppe/projects/K2-Camera-Widget   Branch: main

Goal: Independently verify the software-engineer's round-2 work. The engineer was told to (1) re-derive `src/viewer/client.mjs` and `src/viewer/app.mjs` from the AMENDED `docs/spec/03-viewer.md` (defects DEF-01 R5 / DEF-02 R8 were fixed in the spec by the coordinator), (2) implement `docs/spec/04-plasmoid-skeleton.md`, (3) implement `docs/spec/05-bridge-settings.md`. You produce zero code.

## Task

### Check 1 — Phase-03 fix (defect closure)

1. Extract the first two fenced code blocks from `docs/spec/03-viewer.md` and diff against `src/viewer/client.mjs` and `src/viewer/app.mjs` (python3 + difflib, ignore trailing newline only).
2. Confirm both defects are closed in the code (do NOT trust the spec — evidence the actual files):
   - DEF-01: `class K2TerminalError extends Error {}` exists; the `_runConnect` catch block routes `K2TerminalError` → `setState('error', …)` with `return` (no reconnect) and everything else → `setState('offline', …)` + `_scheduleReconnect`; `_onConnectionState` uses an `everLive` branch (reconnecting vs offline-before-media); the signalling loop tracks `sawHttpResponse` and throws `K2TerminalError` only when an HTTP response was seen.
   - DEF-02: `app.mjs` live status interval includes `age ${…}s` from `getStatus().lastFrameAge`.
3. Tests: `/usr/bin/node --test tests/` → expect 15 pass, 0 fail, 0 skipped. Also `/usr/bin/node --check` on both fixed files.

### Check 2 — Phase 04

1. Spec fidelity: diff the spec's `metadata.json` and `main.qml` blocks against `src/plasmoid/metadata.json` and `src/plasmoid/contents/ui/main.qml`.
2. `qmllint src/plasmoid/contents/ui/main.qml` → exit 0 (use /usr/sbin/qmllint if needed).
3. `kpackagetool6 --type Plasma/Applet --list | grep k2camerawidget` → shows `com.github.k2camerawidget` (use /usr/sbin/kpackagetool6 if needed).

### Check 3 — Phase 05

1. Spec fidelity: diff spec blocks vs `scripts/sync-viewer.sh`, `src/plasmoid/contents/ui/main.qml`, `src/plasmoid/contents/config/config.qml`, `src/plasmoid/contents/config/configGeneral.qml`. Note: main.qml should now be the phase-05 version (WebEngineView + bridge), not the phase-04 placeholder.
2. `scripts/sync-viewer.sh` is executable; run it once and confirm: (a) exit 0, (b) output starts `wrote src/plasmoid/contents/ui/viewer.html`, (c) the generated file contains `class K2CameraClient` (the fixed client) and no `src="app.mjs"`. Re-running it must produce the same file (determinism: run twice, compare sha256).
3. `qmllint` on all three QML files → exit 0.
4. `kpackagetool6 --type Plasma/Applet --list | grep k2camerawidget` and check `~/.local/share/plasma/plasmoids/com.github.k2camerawidget/` contains `contents/ui/viewer.html` after the engineer's `--upgrade` (report what is actually there).

## Definition of done

- `docs/goal/verification/round2-review.md` exists: one section per check, PASS/FAIL + quoted evidence each; DEF-01/DEF-02 closure verdicts; final SHIP or NO-SHIP with a numbered defect list (severity P0/P1/P2, file:line, description).
- Note: commits may land while you work — pin your verdict to the commit hashes you verified (record them).

## Owned paths

- `docs/goal/verification/round2-review.md` only. Never touch `src/`, `tests/`, `scripts/`. Do NOT commit. Do NOT fix defects.

## Constraints

- No browser, no GUI, no printer, no package installs, no servers. Static + unit verification only.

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
