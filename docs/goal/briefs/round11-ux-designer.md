# Design brief — ux-designer — Round 11: K2 Camera Widget project homepage (GitHub Pages)

Project: /home/sheppe/projects/K2-Camera-Widget · branch main · HEAD 68b2da2
Your deliverables go under `docs/goal/design/` (commit only those files).

## What we're building

A one-page public project homepage for **K2 Camera Widget** (KDE Plasma 6 widget showing a Creality
K2-series printer's live camera feed). It will be a **static, dependency-free site** (plain
HTML + CSS, no frameworks, no external fonts/CDNs/analytics) served from the repo's `site/` folder
via GitHub Pages at `https://sheppe.github.io/K2-Camera-Widget/`.
The owner asked that you own the **look and feel**; the coordinator implements from your spec, then
you review the built page.

## Source material (read these)

- `README.md` — features, install steps, requirements, status-bar states, facts/claims allowed
- `assets/logo.svg`, `assets/logo-512.png` — the logo (Breeze-blue rounded badge, white viewfinder
  brackets + stroke K2 monogram, green live dot top-right, gradient #1b86e0 → #0a3f7d)
- `assets/screenshot-live.png` — 905×635 real widget screenshot (dark UI: Camera switch ON,
  printer-chamber live view, status bar "Live" + "Set IP…"); privacy-audited
- `docs/store-listing.md` — approved product description/tags (reuse wording, don't contradict)
- `docs/compat-matrix.md`, `docs/protocol.md` — compatibility/architecture facts if needed

## Hard constraints

- **Only link destinations that are live:** GitHub repo `https://github.com/sheppe/K2-Camera-Widget`,
  releases page `.../releases/latest`, direct asset download
  `https://github.com/sheppe/K2-Camera-Widget/releases/latest/download/com.github.k2camerawidget.plasmoid`,
  issues, LICENSE file on GitHub. The KDE Store listing is **not published yet** — do not link it or
  claim it exists (you may mention it as planned in one neutral line, no dead link, no fake badge).
- No invented claims/stats/testimonials/awards; no screenshots we don't have; no emoji; no hype.
- No external requests of any kind (system font stack only; inline SVG icons allowed).
- Dark theme preferred (the screenshot and logo are dark-friendly) — if you think a light scheme
  adds value, specify it, but keep scope to one primary scheme.
- Tone: calm, confident, technical; friendly to Plasma/KDE and 3D-printing audiences.
- Accessibility is a requirement, not a bonus.

## Deliverable 1 — `docs/goal/design/homepage-spec.md`

1. **Page structure** — ordered sections with purpose and what content goes in each (e.g., hero,
   screenshot, features, install, compatibility/requirements, footer; your call).
2. **Design tokens** — exact values: color palette (hex/rgb; background, surface, borders, text,
   muted text, accent, live green, focus ring; gradient usage), typography (system stack; sizes,
   weights, line-heights, hero clamp(), max line lengths), spacing scale, container width,
   radii, shadows/glow treatment, button/CTA variants (primary/secondary), code snippet style.
3. **Layout specs per section** — hierarchy, grid (desktop/tablet/mobile breakpoints), alignment,
   image treatment for logo and screenshot (frame, radius, border, max width, caption), order
   changes on mobile.
4. **Copy deck (final wording, paste-ready)** — `<title>`, meta description, hero H1 + subhead,
   CTA labels, every section heading + intro + body text, feature titles/blurbs, install steps,
   requirements/compat wording, footer lines (must include GPL-2.0-or-later + "Unofficial community
   project, not affiliated with or endorsed by Creality").
5. **Accessibility checklist** — contrast targets (with the token pairings that satisfy them),
   focus-visible styling, semantic landmarks/headings, alt text for both images, keyboard/reduced
   motion notes.
6. **Anti-patterns / do-not list** — what the implementation must avoid.
7. **Review checklist** — what you will check when reviewing the built page.

## Deliverable 2 (optional but valuable) — `docs/goal/design/homepage-mock.html`

A single self-contained visual mockup implementing the spec (inline CSS, referencing
`../../../assets/logo.svg` and `../../../assets/screenshot-live.png` relatively — it is NOT deployed;
the coordinator ports it to `site/`). If you build the mock, make it close to what you'd ship.

## Rules

- Commit only files under `docs/goal/design/` (explicit `git add`), message like
  `docs: homepage design spec + mockup`. Do not modify README, src/, site/, or anything else.
- Do not open windows or restart anything; offscreen work only.
- Finish with STATUS / SUMMARY / FILES / EVIDENCE / QUESTIONS / NEXT.
