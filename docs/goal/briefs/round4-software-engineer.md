# Coding brief — software-engineer — Round 4: phases 06 (firmware compat) + 07 (CI, packaging)

Repo: /home/sheppe/projects/K2-Camera-Widget   Branch: main

Goal: Implement the K2 Camera Widget per docs/spec/. Your slice: `docs/spec/06-firmware-compat.md` then `docs/spec/07-robustness-release.md`, in that order, with one commit per phase. Phases 01–05 are already implemented and committed — never modify those files except where a spec edit below explicitly says so.

## Part 1 — Phase 06 (firmware compatibility)

Implement `docs/spec/06-firmware-compat.md` exactly:

1. Edit 1: append `fetchPrinterInfo` to `src/viewer/telemetry.mjs` (code block in the spec; the existing import line stays as-is).
2. Edit 2: in `src/viewer/client.mjs`, replace the import line and the entire `_getSession` method with the spec's replacement blocks. Verify the old blocks match what is on disk before replacing; if they do not match, STOP and report in QUESTIONS.
3. Edit 3: append the `fetchPrinterInfo` test to `tests/signalling.test.mjs` (new import line + one test).
4. File 4: create `docs/compat-matrix.md` with the spec's template. Then run `curl -s -m 3 http://192.168.86.58/info` (read-only GET, explicitly permitted) and fill the matrix header line with the printer's model/version values. Leave the three mode rows empty — those require GUI widget interaction and are coordinator-gated.
5. Verify: `/usr/bin/node --test tests/` → 0 failures (16 tests now). `/usr/bin/node --check` on the two edited viewer files.
6. Rebuild + reinstall: `./scripts/sync-viewer.sh` and `kpackagetool6 --type Plasma/Applet --upgrade src/plasmoid`.
7. Commit (explicit paths):
   `git add src/viewer/telemetry.mjs src/viewer/client.mjs tests/signalling.test.mjs docs/compat-matrix.md && git commit -m "feat: firmware compatibility probe and validation matrix"`

## Part 2 — Phase 07 (CI, install script, contributor docs)

Implement the file-creation parts of `docs/spec/07-robustness-release.md` exactly:

1. `.github/workflows/ci.yml` (code block in the spec).
2. `scripts/install.sh` (code block), then `chmod +x scripts/install.sh`.
3. `CONTRIBUTING.md` (code block).
4. Local release checks only (the spec's Part B, B1): `/usr/bin/node --test tests/` → green; `./scripts/sync-viewer.sh`; `kpackagetool6 --type Plasma/Applet --pack src/plasmoid` → a `.plasmoid` file must appear in the repo root (report `ls -la *.plasmoid`). Do NOT delete it.
5. Do NOT tag, push, or create GitHub releases (coordinator-gated). Do NOT run the soak test or the iptables stall drill (coordinator/user-gated).
6. Commit (explicit paths — do NOT include the generated `.plasmoid` file or `src/plasmoid/contents/ui/viewer.html`):
   `git add .github/workflows/ci.yml scripts/install.sh CONTRIBUTING.md && git commit -m "chore: CI, install script, contributor docs"`

## Owned paths

- Part 1: `src/viewer/telemetry.mjs`, `src/viewer/client.mjs`, `tests/signalling.test.mjs`, `docs/compat-matrix.md` (this one file only).
- Part 2: `.github/workflows/ci.yml`, `scripts/install.sh`, `CONTRIBUTING.md`.
- Never touch: `docs/PLAN.md`, `docs/protocol.md`, `docs/spec/`, `docs/goal/`, `src/plasmoid/`, `scripts/sync-viewer.sh`.

## Constraints

- `/usr/bin/node` for tests (PATH node is v18). `kpackagetool6`/`qmllint` may be at `/usr/sbin/`. Do NOT install anything.
- No GUI, no browser, no printer writes. The single permitted network call is the read-only `curl /info` above.
- Explicit-path commits only, never `git add -A`. Two commits total, exact messages.
- Generated files (`src/plasmoid/contents/ui/viewer.html`, `*.plasmoid`) stay untracked.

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
