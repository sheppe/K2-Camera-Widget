# Coding brief — application-tester — Independent verification: phases 02 + 03

Repo: /home/sheppe/projects/K2-Camera-Widget   Branch: main

Goal: Independently verify the work of the software-engineer agent, who has just created `src/viewer/client.mjs`, `src/viewer/app.mjs`, `src/viewer/viewer.html` from `docs/spec/03-viewer.md`. Your slice this round: verification only — you produce zero code.

## Task

Run these four checks independently and record PASS/FAIL with evidence for each:

1. **Spec fidelity.** Extract the three fenced code blocks from `docs/spec/03-viewer.md` (in file order: first ```js block = client.mjs, second ```js block = app.mjs, ```html block = viewer.html). Use python3 to extract the blocks and `difflib.unified_diff` against the corresponding files on disk. Report any difference (ignoring only a trailing newline).
2. **Unit tests.** Run `cd /home/sheppe/projects/K2-Camera-Widget && node --test tests/`. Expect 15 pass, 0 fail.
3. **Static checks.** `node --check` on all four files in `src/viewer/` ending in `.mjs`.
4. **Requirements review (R1–R8).** Read the "Feed reliability requirements" section of `docs/PLAN.md`. For each R1…R8, locate the implementing code in `client.mjs` (or `app.mjs` where applicable), quote the exact line(s) that satisfy it, and tick it. Flag any R you cannot evidence.

## Definition of done

- `docs/goal/verification/phase03-review.md` exists and contains: one section per check, each with PASS/FAIL, the evidence (commands + quoted output), and the R1–R8 table with line references.
- A final verdict: SHIP or NO-SHIP with a numbered defect list (each defect: severity P0/P1/P2, file, line, description).

## Owned paths

- `docs/goal/verification/phase03-review.md` — only you create/edit this.
- Never touch `src/`, `tests/`, `scripts/`, `.github/`. Do NOT commit anything. Do NOT fix defects — only report them.

## Constraints

- Do NOT run a browser, do NOT connect to the printer or any network host, do NOT install packages, do NOT start servers.
- If the engineer's files are absent when you start, report BLOCKED with the reason — do not create them yourself.

## Standing orders (non-negotiable)

Your report is evidence, not opinion: every claim carries the command that produced it and its quoted output. Re-derive everything from the working tree; do not trust the implementer's summary. Check the diff, not just the summary.

## Report back

```
STATUS: DONE | PARTIAL | BLOCKED
SUMMARY: ...
FILES: ...
EVIDENCE: <commands run + quoted output>
QUESTIONS: ...
NEXT: ...
```
