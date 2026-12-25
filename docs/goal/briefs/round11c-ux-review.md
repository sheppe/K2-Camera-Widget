# Review brief — ux-designer — Round 11c: review the built LIVE homepage

The homepage you designed is implemented and **live**: **https://sheppe.github.io/K2-Camera-Widget/**
(repo `site/index.html`, deployed by `.github/workflows/pages.yml`).

What the coordinator changed vs your `docs/goal/design/homepage-mock.html`:
- the three `../../../assets/...` references were re-based to `assets/...` (assets copied into `site/assets/`)
- head-only additions: `<link rel="canonical">`, author meta, Open Graph + Twitter-card meta tags
- nothing else (no CSS/markup/copy changes)

## Your job

Review the **live built page** against `docs/goal/design/homepage-spec.md` and the **section 7 review
checklist** in it, using these real browser screenshots (Chromium, 1280×900 desktop / 390×844 DPR2
mobile; captured from the live URL):

- `/home/sheppe/.hermes/cache/scratch/homepage/desktop-top.png` — desktop viewport
- `/home/sheppe/.hermes/cache/scratch/homepage/desktop-full.png` — desktop full page (1280×4865)
- `/home/sheppe/.hermes/cache/scratch/homepage/mobile-top.png` — mobile viewport
- `/home/sheppe/.hermes/cache/scratch/homepage/mobile-full.png` — mobile full page (390×8049)
- downscaled copies if the full-page images are too big: `desktop-full-small.png` (800w),
  `mobile-full-small.png` (360w)

Check the shipped site itself too: `site/index.html` (code/link/a11y verification) and the live URL
(HTTP 200 verified; assets logo.svg, logo-512.png, screenshot-live.png all load; 0 horizontal
overflow at 390px; 15 anchors OK; no external resource loads).

## Deliverable

`docs/goal/verification/homepage-review.md` — commit this file ONLY.

- `VERDICT: SHIP` or `VERDICT: NO-SHIP`
- Findings `HP-DEF-xx` with severity (P0/P1/P2), evidence (screenshot observation or code line),
  and the exact suggested fix. Be concrete and surgical — no redesign.
- Confirm the section-7 checklist items you could verify, and list anything you could not verify.
- If there are only minor P2 wording/polish issues, still SHIP and list them as follow-ups.
- Do not modify site/, docs/spec/, source files, or other docs.

## Rules

- Commit with an explicit `git add docs/goal/verification/homepage-review.md` and message
  `docs: homepage review (live page)`.
- Offline review only: no windows on the owner's desktop, no restarts, no pushes.
- Finish with STATUS / VERDICT / FINDINGS / EVIDENCE / NEXT.
