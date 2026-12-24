# Docs brief — technical-writer — Round 10: logo + screenshot into README, assets notes, KDE Store kit

Repo: /home/sheppe/projects/K2-Camera-Widget · branch main · HEAD 4d4b7ab (clean tree)

## Assets now in the repo

- `assets/logo.svg` — vector master (512 viewBox; SPDX GPL-2.0-or-later header)
- `assets/logo-512.png`, `assets/logo-256.png` — renders of the master
- `assets/screenshot-live.png` — 905×635 owner screenshot: the widget with the Camera switch ON, the
  live printer-chamber view, bottom status bar `Live` + `Set IP…` (privacy-audited clean: no IPs,
  hostnames or desktop clutter)
- README already has a centered logo block at the very top (added in c825ce5); keep it (you may
  refine its alt text).

## Required edits (docs only)

1. **README.md**
   - Add a **screenshot/preview** right after the opening paragraph/status block (before the feature
     list): embed `assets/screenshot-live.png` with a meaningful alt text and a sensible display
     width (use an HTML `<img … width="640">` so it doesn't render at full 905px), with a one-line
     caption: live view of the printer chamber, Camera switch ON, status bar showing `Live` and the
     always-available `Set IP…`.
   - Keep the logo header and everything else accurate.
2. **CONTRIBUTING.md** — add a short **Assets** section:
   - logo master is `assets/logo.svg` (SPDX GPL-2.0-or-later); PNG renders are generated from it:
     `rsvg-convert -w 512 -h 512 assets/logo.svg -o assets/logo-512.png` (and `-w 256` for the smaller
     render) — change the master, re-render, never hand-edit the PNGs;
   - screenshots live in `assets/` with lowercase-dash names (`screenshot-live.png`);
   - screenshots for the README/store must not contain personal data (IP addresses, hostnames,
     file paths, desktop notifications).
   - Link to `docs/store-listing.md` from wherever release/distribution is discussed.
3. **NEW `docs/store-listing.md` — KDE Store submission kit** (ready-to-paste, factual):
   - Where to submit: **store.kde.org → Add Product → Plasma 6 Extensions → Plasma 6 Applets**;
     note it feeds Plasma's **Add Widgets → Get New Widgets…** dialog; no review gate in practice.
   - Fields to paste: Name *K2 Camera Widget*; one-line summary; description (concise, based on
     README intro + feature list; mention K2/K2 Plus/K2 Pro, LAN-only, real switch, auto-recovery,
     always-available Set IP, Plasma 6 + QtWebEngine, GPL-2.0-or-later); license GPL-2.0-or-later;
     homepage `https://github.com/sheppe/K2-Camera-Widget`; version `0.1.0`; release URL
     `https://github.com/sheppe/K2-Camera-Widget/releases/tag/v0.1.0`.
   - Suggested tags/keywords (plasma6, plasmoid, widget, creality, k2, 3d-printing, webcam, camera, …).
   - Files to upload: product file `com.github.k2camerawidget.plasmoid` (release asset), preview
     image `assets/logo-512.png` + `assets/screenshot-live.png`; recommend adding 1–2 more
     screenshots later (Set IP overlay, an error/status example).
   - The archive includes `metadata.json`, `contents/` and `LICENSE` (GPL-2.0-or-later).
4. Do not touch `src/`, `docs/spec/`, `docs/goal/`, or code blocks.

## Rules

- Docs only. No personal data (no real printer IPs — examples use `192.168.1.50`; no `/home/...`
  paths, no internal team refs). No invented claims; keep the product's tone (direct, no hype).
- Verify: relative links resolve, images exist, markdown renders (tables/links), privacy grep clean.
- `git add` explicit paths (README.md, CONTRIBUTING.md, docs/store-listing.md) and commit:
  `docs: incorporate logo and screenshot; add KDE Store submission kit`.
- Finish with STATUS / SUMMARY / FILES / EVIDENCE (grep + link-check output).
