# Coding brief — software-engineer — Round 4b: CI package-check fix (spec 07 amended)

Repo: /home/sheppe/projects/K2-Camera-Widget   Branch: main

Context: Your round-4 question about `kpackagetool6 --pack` was ruled: ACCEPTED. `docs/spec/07-robustness-release.md` has been amended — the "Package check" CI step and B1 now use a plain zip, and the pacman tooling list gained `zip`. Your job: re-derive the one affected file and verify.

## Task

1. Re-derive `.github/workflows/ci.yml` from the amended `docs/spec/07-robustness-release.md` code block (the yaml block under "### File 1"). Verify with difflib equality (ignore trailing newline only). The only changes vs. your committed version: the Package check step is now `(cd src/plasmoid && zip -r ../../com.github.k2camerawidget.plasmoid metadata.json contents)` + `unzip -l com.github.k2camerawidget.plasmoid`, and the pacman line ends with `git zip`.
2. Verify locally that the package step works exactly as CI will run it:
   - `./scripts/sync-viewer.sh` → exit 0
   - `(cd src/plasmoid && zip -r ../../com.github.k2camerawidget.plasmoid metadata.json contents)` → exit 0
   - `unzip -l com.github.k2camerawidget.plasmoid` → metadata.json at archive root plus contents/ tree
3. Commit (explicit path, exact message):
   `git add .github/workflows/ci.yml && git commit -m "fix: package check via zip (kpackagetool6 --pack removed in kpackage 6.33)"`
   Do NOT stage the regenerated `.plasmoid` file (gitignored).

## Constraints

- No GUI, no browser, no printer, no other file changes, no `git add -A`.
- If the amended spec block does not match your expectations, STOP and report in QUESTIONS.

## Standing orders (non-negotiable)

Produce well-written, robust, and SECURE code.

- Well-written: idiomatic, consistent with the repo's style; names say what things are; small cohesive units; no dead code; comments explain why.
- Robust: validate every input; handle errors, edge cases and partial failure; no silent failures; clean up resources; include a test that would fail if the change regressed.
- SECURE: treat all input as hostile; no secrets in code, logs or commits; least privilege; safe defaults; minimal, vetted dependencies.

## Report back

```
STATUS: DONE | PARTIAL | BLOCKED
SUMMARY: ...
FILES: ...
EVIDENCE: <commands run + quoted output>
QUESTIONS: ...
NEXT: ...
```
