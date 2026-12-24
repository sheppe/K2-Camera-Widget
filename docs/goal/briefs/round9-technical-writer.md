# Docs brief — technical-writer — Round 9: README sync for round-8 behavior

Repo: /home/sheppe/projects/K2-Camera-Widget · branch main · HEAD: e52d509 (clean tree)

## Context

Round 8 fixed an owner-reported lockout: the in-widget **Set IP…** button used to appear only until an
IP was stored, and the only other edit path (Plasma Configure dialog) is broken on some sessions — so a
mistyped IP could not be corrected. The fix (commits `fbd95c0`, `81ff357`, verified SHIP in
`docs/goal/verification/round8-review.md`):

- **Set IP… is always visible in the status bar** — with or without a stored IP. It opens the
  in-widget overlay prefilled with the current IP; Save persists and pushes the new value.
- Saving a changed **IP clears a terminal `error`** back to Off (so the Camera switch works again);
  saving a changed **mode clears a terminal error** too. While connecting/live/etc. a changed IP or
  mode reconnects straight to it; while idle it's just stored.
- Set IP…, Save, empty-field inline error, Cancel/Escape — unchanged.
- Remote exists now: `https://github.com/sheppe/K2-Camera-Widget` (public, GPL-2.0-or-later).

## Required edits (docs only)

1. **README.md** — bring it fully in line with the current behavior:
   - The feature bullet around line 19 ("First-run setup in the widget…") and the Quick start step
     around lines 47–51 ("Set the printer IP. On first run…") must say the Set IP… button is
     **always available** to set or change the IP, that the dialog is prefilled, and that saving a
     corrected IP (or mode) after a terminal error returns the widget to Off so the switch can be
     used again. Keep the first-run hint copy accurate (`Set printer IP to start` still shows until
     an IP is stored).
   - Anywhere it implies Set IP is first-run-only or that Configure is the only way to change the IP
     (around line 62): adjust — Configure is one path, the always-visible Set IP… button is the
     reliable one (and the fallback when the settings dialog is unavailable).
   - Quick start step 1: put the actual clone URL in the code block
     (`git clone https://github.com/sheppe/K2-Camera-Widget.git`); keep the rest of the flow.
   - Keep the License section (GPL-2.0-or-later), the status-bar states table (error/Off wording
     unchanged), and the no-personal-data rule (examples use `192.168.1.50`; no real IPs, no
     `/home/...` paths, no team-internal refs like docs/goal or briefs).
2. **Any other public doc that states the old behavior** — grep first (`README.md`, `CONTRIBUTING.md`,
   `docs/PLAN.md`, `docs/compat-matrix.md`); update only if it actually contradicts round 8. Do not
   touch `docs/spec/` code blocks or `docs/goal/`.

## Rules

- Docs only; no source/QML/JS changes. `git add` explicit paths, commit
  `docs: sync README for always-available Set IP and error-clearing edits`.
- Verify: grep for stale first-run-only wording; check relative links; report exact
  files/lines changed and the grep evidence.
- Don't include personal data or internal team references. Finish with STATUS/SUMMARY/FILES/EVIDENCE.
