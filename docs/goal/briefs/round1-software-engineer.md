# Coding brief — software-engineer — Implement phase 03: standalone viewer with anti-freeze client

Repo: /home/sheppe/projects/K2-Camera-Widget   Branch: main

Goal: Implement the K2 Camera Widget phases per docs/spec/. Your slice this round: docs/spec/03-viewer.md, implemented exactly.

## Task

Create three files with EXACTLY the contents given in `docs/spec/03-viewer.md`, in the order listed there:

1. `src/viewer/client.mjs` — the WebRTC session manager with the anti-freeze watchdog (code block 1 in the spec).
2. `src/viewer/app.mjs` — UI wiring (code block 2).
3. `src/viewer/viewer.html` — the page (code block 3).

The spec file is authoritative: type the code blocks as-is. Do not "improve" them, do not reformat, do not add files. Phases 01–02 files (src/viewer/signalling.mjs, src/viewer/telemetry.mjs, tests/signalling.test.mjs) already exist — do not modify them unless the spec says so (it does not).

## Definition of done

- The three files exist and match the spec's code blocks (modulo a trailing newline at end of file).
- `node --test tests/` still passes: 15 tests, 0 failures.
- `node --check` passes on both new .mjs files.
- Commit with explicit paths and the exact message below.

Verify with:

```
cd /home/sheppe/projects/K2-Camera-Widget && node --test tests/ && node --check src/viewer/client.mjs && node --check src/viewer/app.mjs
```

Commit:

```
git add src/viewer/client.mjs src/viewer/app.mjs src/viewer/viewer.html && git commit -m "feat: standalone viewer with anti-freeze watchdog client"
```

## Owned paths

- `src/viewer/client.mjs`, `src/viewer/app.mjs`, `src/viewer/viewer.html` — only you edit these.
- Never touch: `tests/`, `docs/`, `src/plasmoid/`, `scripts/`, `.github/`, `src/viewer/signalling.mjs`, `src/viewer/telemetry.mjs`.

## Constraints

- Do NOT run a browser, do NOT connect to any printer or network host, do NOT install packages, do NOT start servers. Static + unit verification only — the coordinator handles live testing.
- No `git add -A`, no other commits.
- If something in the spec looks wrong or contradicts the existing files, STOP and put it in QUESTIONS. Do not improvise.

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
EVIDENCE: <commands run + quoted output>
QUESTIONS: ...
NEXT: ...
```

Ask questions in QUESTIONS rather than guessing.
