# Verification brief — application-tester — Round 8: wrong-IP lockout fix

Repo: /home/sheppe/projects/K2-Camera-Widget · branch main · HEAD 0f81fbc
Commits under test: `fbd95c0` (main.qml + app.mjs), `81ff357` (app.mjs), `0f81fbc` (spec splices).

## What the owner reported (serious miss)

After ANY IP was saved (including a mistyped one), the in-widget **Set IP…** button disappeared
(it was visible only while `printerIp` was empty) and the only other settings path — the Plasma
applet Configure dialog — is broken in the owner's Plasma session (blank page stack, shell-side bug).
Result: a wrong IP locked the user out of configuration until the config was reset by hand.

## Required behavior (acceptance criteria — derive your own checks)

1. **Set IP… visible/usable at any time**, independent of `printerIp` (`main.qml`: no visibility
   binding on `setupButton`; status-bar Row width always reserves the button; `cancelSetup` always
   returns focus to it).
2. **Overlay prefills the stored IP** on open; Save persists + pushes config; empty Save still shows the
   inline error and changes nothing; Cancel/Escape closes unchanged.
3. **`window.k2.setConfig` state branch table** (`src/viewer/app.mjs`):
   - `idle`: host/mode change stored only, no connect.
   - ACTIVE (`connecting`, `live`, `stalled`, `reconnecting`, `offline`): host or mode change →
     reconnect to the new host/mode; same-value no-op → no reconnect; host cleared → disconnect → idle.
   - `error` (terminal): **host OR mode change → `client.setState('idle')`, detail cleared, no
     reconnect in that call** (beat: `active` must be computed AFTER the reset), then switch ON connects
     against the new host/mode; unchanged settings → stays `error`.
4. **Regressions**: first-run hint ("Set printer IP to start") still shown when idle + no IP; round-6b
   scoping intact (`pushConfig`/`Connections` inside `fullRepresentation`); switch checked-state
   derivation; Validator; `writeConfig`; config keys unchanged.
5. **Spec fidelity**: spec 03 code-block #1 byte-equal to `src/viewer/app.mjs`; spec 05 code-block #1
   byte-equal to `src/plasmoid/contents/ui/main.qml`; no drift in those specs' other blocks.
6. **Gates reproduce**: `/usr/bin/node --test tests/` → 19/19; `qmllint` on the 3 QML files → exit 0;
   `./scripts/sync-viewer.sh` regenerates and the generated inline module contains the new condition;
   package zip = 11 files including `LICENSE` at root.

## What to do

- Independently review the diffs (`git show fbd95c0 81ff357`, plus 0f81fbc splices). Do NOT trust the
  engineer's claims or this brief's wording — re-derive from the code and the criteria.
- Reproduce what you can yourself: run tests, qmllint, sync + inline `node --check`, zip listing, and
  write your OWN small scratch harness (e.g. `~/.hermes/cache/scratch/round8-tester.mjs`) to exercise
  the `setConfig` branch table against the real module logic if feasible (stub DOM/fetch/WebSocket as
  the engineer's harness did); remove scratch files when done. State clearly what could not be
  exercised live (real Plasma rendering, real printer) and why.
- Check for edge cases the engineer may have missed: error + host cleared; error + same host/mode
  resend; idle prefilled edit; first-run with no IP; mode-only change while error; rapid save twice;
  switching ON right after an error-clearing edit; `applyConfig` partial fields (e.g. pushing
  `{autoReconnect}` only must NOT clear an error); detail-clearing.
- Do NOT modify source/specs. You may commit ONLY `docs/goal/verification/round8-review.md`:
  verdict line `VERDICT: SHIP` or `VERDICT: NO-SHIP`, findings `R8-DEF-xx` with severity + evidence,
  commands + outputs, and anything left unexercised.
- Finish with STATUS / SUMMARY / FILES / EVIDENCE / VERDICT / QUESTIONS / NEXT.

## Standing rules

- Commit only your report file (explicit path); no restructuring; no `git add -A`.
- Do not kill processes, do not restart plasmashell, no windows on the owner's desktop.
