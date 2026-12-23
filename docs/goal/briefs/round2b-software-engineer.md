# Coding brief — software-engineer — Round 2b: resume round 2 after coordinator ruling

Repo: /home/sheppe/projects/K2-Camera-Widget   Branch: main

Context: your round-2 run flagged that the phase-04 `metadata.json` spec block lacked `"KPackageStructure": "Plasma/Applet"`, breaking `kpackagetool6 --list` and `--upgrade`. **Coordinator ruling: ACCEPTED.** `docs/spec/04-plasmoid-skeleton.md` has been amended. Resume from the working tree you left (phase-04 files uncommitted, part 1 already committed as 31e6451).

## Task

1. **Metadata fix.** Re-derive `src/plasmoid/metadata.json` from the UPDATED `docs/spec/04-plasmoid-skeleton.md` code block (it now contains `"KPackageStructure": "Plasma/Applet"`). Verify with difflib that the file equals the amended block (modulo trailing newline).
2. **Clean up the leftover install artifact** from the failed attempt (exact path, your own artifact — this is the one removal you are permitted):
   `rm -rf /home/sheppe/.local/share/plasma/plasmoids/com.github.k2camerawidget`
3. **Verify phase 04:**
   - `qmllint src/plasmoid/contents/ui/main.qml` → exit 0
   - `kpackagetool6 --type Plasma/Applet --install src/plasmoid` → `Successfully installed ...`
   - `kpackagetool6 --type Plasma/Applet --list | grep k2camerawidget` → shows `com.github.k2camerawidget`
4. **Commit phase 04** (explicit paths, exact message):
   `git add src/plasmoid/metadata.json src/plasmoid/contents/ui/main.qml && git commit -m "feat: plasma widget skeleton (installable empty applet)"`
5. **Then Part 3 (phase 05)** exactly per your original round-2 brief and `docs/spec/05-bridge-settings.md`: sync-viewer.sh (+chmod), main.qml replacement, config.qml + configGeneral.qml, run sync script, qmllint all three, `--upgrade` (must now succeed), then:
   `git add scripts/sync-viewer.sh src/plasmoid/contents/ui/main.qml src/plasmoid/contents/config/config.qml src/plasmoid/contents/config/configGeneral.qml && git commit -m "feat: widget video surface, QML toggle, and settings bridge"`
   Leave the generated `src/plasmoid/contents/ui/viewer.html` untracked.
6. Two commits total this run. Do NOT redo part 1.

## Constraints

- `/usr/bin/node` for tests; `kpackagetool6`/`qmllint` may be at `/usr/sbin/`. No installs, no GUI, no browser, no printer, no `git add -A`.
- If anything else mismatches the spec, STOP and report in QUESTIONS.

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
