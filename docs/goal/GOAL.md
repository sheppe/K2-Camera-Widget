# Goal — K2 Camera Widget implementation via the Coding team

**Coordinator:** Ipa (default profile). **Team:** software-engineer, application-tester, ux-designer (Coding group).

## Objective

Implement phases 03–07 of the K2 Camera Widget exactly as specified in `docs/spec/03…07-*.md`, with the anti-freeze requirements R1–R8 of `docs/PLAN.md` as hard constraints. Phases 01–02 are complete and committed (scaffolding, protocol layer, 15/15 tests green).

## Work split and ownership

| Agent | Owns | Never touches |
|---|---|---|
| software-engineer | `src/viewer/`, `src/plasmoid/`, `scripts/`, `.github/` (per phase brief) | `docs/`, `tests/` (except when a phase brief explicitly says so) |
| application-tester | `docs/goal/verification/` | `src/`, `tests/`, `scripts/`, `.github/` — never commits |
| ux-designer | `docs/goal/verification/ux-*.md` (phase 05 review) | `src/` — never commits |

## Rules

- One phase (or paired phases) per round. Each round: one fan-out dispatch, then verification, then fixes if needed.
- The phase spec is authoritative: files must match the spec contents exactly. Deviations = stop and ask.
- Live-printer and browser checks are coordinator/user-gated; agents do static + unit verification only, unless a brief says otherwise.
- Explicit-path commits only, never `git add -A`. Only software-engineer commits code.
- All reports use the standard format: STATUS / SUMMARY / FILES / EVIDENCE / QUESTIONS / NEXT.

## Phase status

| Phase | Spec | Status |
|---|---|---|
| 01 | docs/spec/01-repo.md | DONE (coordinator, commit 512f649) |
| 02 | docs/spec/02-protocol-layer.md | DONE (coordinator, tests 15/15) |
| 03 | docs/spec/03-viewer.md | Round 1 — dispatched |
| 04 | docs/spec/04-plasmoid-skeleton.md | queued |
| 05 | docs/spec/05-bridge-settings.md | queued |
| 06 | docs/spec/06-firmware-compat.md | queued |
| 07 | docs/spec/07-robustness-release.md | queued |

## Verification gate (whole goal)

`node --test tests/` green, `qmllint` clean, packaged `.plasmoid` valid, R1–R8 evidenced in `client.mjs`, live-video + stall-drill checks pass (coordinator/user).
