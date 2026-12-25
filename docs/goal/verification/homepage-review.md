# Homepage review — live built page (Round 11c)

**Reviewer:** ux-designer
**Subject:** live homepage `https://sheppe.github.io/K2-Camera-Widget/` (`site/index.html`,
deployed by `.github/workflows/pages.yml`)
**Reference:** `docs/goal/design/homepage-spec.md` (§7 review checklist) and
`docs/goal/design/homepage-mock.html`
**Artifacts:** live screenshots in `/home/sheppe/.hermes/cache/scratch/homepage/`
(`desktop-top.png`, `desktop-full.png`, `mobile-top.png`, `mobile-full.png`) plus an offline headless
Chromium audit of `site/index.html` (byte-identical to the live page).

---

## VERDICT: SHIP

The built page matches the approved design spec and mock. No P0 or P1 defects. Three minor P2
polish items are listed below as follow-ups; none block shipping.

---

## Findings

### HP-DEF-01 — K2 Pro validation phrase wraps mid-phrase on desktop (P2, polish)

**Evidence (live page, 1280px):** in the Compatibility → Printers panel, the green span
`live-validated on firmware 1.0.0` breaks after "live-validated", so the K2 Pro row renders as:

```
K2 Pro    Shares the WebRTC protocol · live-validated
          on firmware 1.0.0
```

Measured in the live DOM at 1280px: `.validated` returns two client rects
(`x=432 y=4344 w=108` and `x=235 y=4365 w=95`); `.model-note` line count = 2. At 390px the phrase
fits on one line (206px inside a 212px column); at 320px it wraps inside its block cleanly.

**Exact fix (markup-only, wording unchanged) — `site/index.html`, Printers list, K2 Pro row:**
replace

```html
<span class="model-note">Shares the WebRTC protocol · <span class="validated">live-validated on firmware&nbsp;1.0.0</span></span>
```

with

```html
<span class="model-note">Shares the WebRTC protocol<br><span class="validated">live-validated on firmware&nbsp;1.0.0</span></span>
```

(or, equivalently, add `.validated { display: block; margin-top: 2px; }` and drop the ` · `
separator). Result at 1280px: "Shares the WebRTC protocol" on line 1, the green validation phrase
whole on line 2. No copy change; the non-breaking space in `firmware 1.0.0` is preserved.

### HP-DEF-02 — First-run step 02 splits the inline-code UI hint across lines (P2, polish)

**Evidence (live page, all widths):** in Install → First run → step 02, the inline code label
`Set printer IP to start` wraps between "printer" and "IP" because inline code only breaks at
spaces. Measured line rects: 1280px → 2 rects of 91px each; 390px and 320px → 2 rects of
115px + 68px. It renders as `Set printer` / `IP to start.`, splitting a quoted UI label.

**Exact fix — `site/index.html`, CSS:** add one rule to the Install styles:

```css
.run-step code { white-space: nowrap; }
```

Checked geometry: the widest inline code in `.run-step` is `Set printer IP to start` at ~183px;
the step column is 280px even at a 320px viewport (and `192.168.1.50` = 104px, `http://` = 65px),
so the label moves to the next line whole and cannot overflow at ≥320px.

### HP-DEF-03 — Caption sits only 4px below the bottom viewfinder brackets (P2, polish, optional)

**Evidence (live page, ≥720px only):** `.shot-frame::after` draws the four L-shaped brackets at
`inset: -12px`, so their bottom tips extend 12px below the frame; `.shot figcaption` has
`margin-top: 16px`. Measured `bracketBottomGap = 4px` at 1280px (frame bottom 535, figcaption top
551). A native-resolution crop of the live desktop page confirms no overlap (the bracket sits at
the far right, the caption starts left and wraps before it), but the vertical breathing room
between the bracket tips and the first caption line is tight. Brackets are hidden ≤719px, so the
issue does not exist on mobile.

**Exact fix — `site/index.html`, CSS:**

```css
.shot figcaption { margin-top: 24px; }
```

(One-line change; replaces the current 16px. Alternatively reduce the bracket inset from `-12px`
to `-9px` in `.shot-frame::after`.)

### Notes (not defects)

- `site/assets/logo-256.png` and `logo-512.png` are deployed but not referenced by the page. Fine
  (available for KDE Store / social use); no dead requests are triggered by them.
- The inline `<style>` header comment still reads "homepage mockup"; cosmetic only.
- Supplied `mobile-full.png` is 780×12000 (12000 device px = 6000 CSS px at DPR2), while the live
  mobile page is 8049 CSS px tall (verified locally). The file is cropped by the capture tool at
  12000 device px, so it omits the end of Install, the whole Compatibility band and the footer.
  Not a site defect — the live page height was verified in headless Chromium against the
  byte-identical `site/index.html`, and the omitted region is covered by HP-DEF-01 geometry checks
  and DOM audit below.
- Supplied `desktop-top.png` differs from the top 900px of `desktop-full.png` by 13.7% of pixels,
  concentrated in high-frequency areas (screenshot, small text, radial glow), with identical
  dimensions and 0px offset. This is a capture-scale/antialiasing difference, not a page
  difference: `desktop-full.png` (1280×4865) matches my own DPR1 render of `site/index.html` to
  1.8% (text antialiasing only), and `mobile-top.png` matches my own DPR2 render pixel-for-pixel
  (0.000% pixels differing by >8/255).

---

## Verified against the spec §7 checklist

### Content and head

- [x] `<html lang="en">`; `<meta name="viewport" content="width=device-width, initial-scale=1">`
      (no `maximum-scale`); `<title>K2 Camera Widget — K2-series printer camera for KDE Plasma 6>`;
      meta description, `color-scheme: dark`, `theme-color: #080b11`, favicon `assets/logo.svg`
      all as specified.
- [x] Diff `homepage-mock.html` → `site/index.html` is 50 lines: the three `../../../assets/…`
      paths re-based to `assets/…`, and head-only additions (`author`, `canonical`, OG + Twitter
      card meta). No CSS, markup or copy changes.
- [x] Headings, paragraphs, CTA labels, status rows, models, requirements, install commands and
      footer lines are identical to the approved copy deck (curly apostrophes, `…` in `Set IP…` /
      `Connecting…`, `—`, `×`, `→`, `·`, `©`, `firmware 1.0.0` non-breaking, `Add Widgets` without
      ellipsis).
- [x] Footer contains `GPL-2.0-or-later` and the exact string
      `Unofficial community project, not affiliated with or endorsed by Creality.`
- [x] KDE Store appears exactly once, as the neutral line `A KDE Store listing is planned; it is
      not published yet.` — no link, no URL, no badge. No claim outside the README / store-listing
      facts (v0.1.0, K2/K2 Plus/K2 Pro shared protocol, K2 Pro live-validated firmware 1.0.0,
      K2 SE unconfirmed, requirements).

### Links and network

- [x] Live URL: `HTTP 200`, 39,902 bytes; sha256
      `370d7e4cb885c5113b9c87b2628ea2aa98f741f1fb2c09c47318eb0fd1d9fffd` — identical to local
      `site/index.html` (same sha256).
- [x] External anchors are only the five allowed GitHub destinations: repo, `releases/latest`,
      direct `…/releases/latest/download/com.github.k2camerawidget.plasmoid` (hero + Option A),
      `issues`, `blob/main/LICENSE`. No KDE Store link, no dead/placeholder links, no
      `target="_blank"`.
- [x] In-page anchors `#main`, `#top`, `#features`, `#how-it-works`, `#install`, `#compatibility`
      all resolve. At 1280px clicking "Features" puts the section top at y=92px with the sticky
      header bottom at y=65px (27px clearance; `scroll-padding-top: 92px` works).
- [x] Headless network log: only 3 requests — `site/index.html`, `site/assets/logo.svg`,
      `site/assets/screenshot-live.png`; 0 failures, 0 console/page errors. No cross-origin
      requests, no `<script>`, no inline `style` attributes outside the icon sprite's own
      `width=0` wrapper.
- [x] Assets: `logo.svg` natural 512×512 rendered 28×28 (header) and 24×24 (footer);
      `screenshot-live.png` natural 905×635 displayed with explicit `905×635` attributes; both
      `complete=true`.

### Visual system and layout

- [x] Computed styles match the tokens: body `rgb(232,238,245)` on `rgb(8,11,17)`; card surface
      `rgb(15,22,32)`; primary button `rgb(6,18,29)` on `rgb(74,168,255)`; secondary
      `rgb(232,238,245)` on `rgb(17,25,38)`; accent link `#7cbcff`; eyebrow `#6db3f8`; mono code
      `rgb(215,227,240)` on `rgb(20,29,41)` 13px/22.75px; system sans and system mono stacks only.
      Hero H1 58px/700 at 1280, H2 39.2px/700, lead 19px/1.62.
- [x] Breakpoints: hero 2-col at 1280 (`440px 560px`) and 1-col at 900px and below; features 3-col
      ≥960 (cards 260px each at 1280), 2-col ≥640, 1-col below; How it works 2-col ≥980; install
      2-col at 1280 (`518px 518px`, both cards 369px tall) and stacked at 1024 (single column);
      compatibility 2-col ≥860 (both panels 305px at 1280); first-run steps 3-col ≥820; status
      rows 2-col ≥480.
- [x] Code blocks: at 1280 both `<pre>` are 466px client = 466px scroll (no scrollbar); at 1024
      single-column install gives 908 = 908; at 390/320 they scroll internally (306→387/465,
      236→387/465) as intended, with `tabindex="0" role="region" aria-label`.
- [x] Header sticky 64px; at 390/320 the four anchor links are hidden (`headerNavVisible` 0),
      brand + GitHub remain; at 1280 all four + GitHub show.
- [x] Live screenshots reviewed: desktop hero/caption (chunk 1), features grid + How it works +
      status panel (chunk 2), How it works bottom + install header (chunk 3), install cards, KDE
      Store note, First run, callout (chunk 4), footer + compat footnote (footer crop), mobile top
      (chunk 1): no clipped text, no overflow, no broken images, no misalignment, equal-height
      panels and cards, status colours amber/green/red rendered on the intended rows.
- [x] Reflow: zero horizontal page overflow at 1440, 1280, 1024, 768, 390 and 320 CSS px
      (document scrollWidth == clientWidth at every width; document heights 4882 / 4865 / 5039 /
      6269 / 8063 / 9137). No element with visible overflow exceeds its client box except the hero
      `.shot-frame` pseudo-element brackets at ≥720px (decorative, inside the container gutter).

### Accessibility

- [x] Single `<h1>` ("K2 Camera Widget"); heading outline H1 → H2 → H3/H4 with no skipped levels
      (24 headings, sequence verified); all five `<main>` sections, all three panels and the
      callout `<aside>` have `aria-labelledby` resolving to their visible heading ids.
- [x] Landmarks: one `<header>`, one `<main id="main">`, one `<footer>`, `<nav aria-label="Primary">`
      and `<nav aria-label="Project links">`.
- [x] All six styled lists (`meta`, `cards`, `steps`, `run-steps`, `models`, `req-list`) carry
      `role="list"`.
- [x] Images: header/footer logo `alt=""` (decorative next to the visible wordmark in the same
      link); screenshot alt is the exact spec string
      ("K2 Camera Widget showing a live view of a 3D printer’s chamber, with the Camera switch on
      and the status bar showing Live and Set IP…") inside a `<figure>` with matching
      `<figcaption>`.
- [x] Keyboard: first Tab focuses "Skip to content", which is visible at top=12px with a
      `2px solid rgb(140,200,255)` outline; second Tab is the brand link with the same outline.
      No `outline: none` anywhere; no `target="_blank"`; 19 focusable elements in DOM order.
- [x] `prefers-reduced-motion: reduce` emulation: `scroll-behavior` computes to `auto`, primary
      button `transition-duration` computes to `1e-05s`. No animations/loops in the CSS.
- [x] Touch targets: all links/buttons/`[tabindex]` ≥24×24 except the inline "repository" link in
      the compatibility footnote (18px tall, WCAG 2.2 inline-link exception); buttons are 46px
      min-height; nav/footer links are padded.
- [x] Contrast (computed token pairs, from the spec table, re-confirmed against computed styles):
      text 16.86:1, muted 9.56:1, faint 7.07:1, accent 9.84:1, live 11.70:1, warn 11.89:1, error
      7.46:1, focus 11.09:1, primary-button ink on fill 7.50:1, code 13.04:1.

---

## COULD NOT VERIFY

1. **Firefox / Safari rendering** — all screenshots and the offline audit used Chromium only
   (backdrop-filter fallback, `text-wrap: pretty`, and `:focus-visible` behaviour were not
   exercised in Gecko/WebKit).
2. **Real screen-reader output** (Orca / VoiceOver / NVDA) — accessibility was verified via the
   DOM/accessibility markup and keyboard script, not live AT speech.
3. **Visual inspection of the truncated part of `mobile-full.png`** — the supplied file stops at
   12000 device px (6000 CSS px), omitting the end of Install, Compatibility and Footer. That
   region was verified from a headless render of the byte-identical `site/index.html` at 390px
   DPR2 (DOM geometry only; the visual check of those mobile slices could not be completed because
   the image tool timed out).
4. **Visual inspection of the Compatibility panels on desktop** — the live desktop crop for the
   Printers/Requirements panels timed out in the image tool; verified via live DOM geometry
   instead (both panels 305px at 1280, no overflow, model/requirement line counts, validated
   span rects). The footer and compat footnote below them were visually inspected from the live
   screenshot.
5. **Live HTTPS keyboard/network instrumentation** — keyboard, reduced-motion, anchor offset and
   network logs were tested on the local `site/index.html`, which was confirmed byte-identical to
   the live response via sha256; the live URL itself was checked for HTTP 200 and body hash only.
6. **Hover / active states** were verified from the stylesheet and computed rest styles only
   (no hover screenshots in the supplied set).

---

## Recommendation

Ship as-is. Apply HP-DEF-01 and HP-DEF-02 as a small coordinator follow-up (both are
markup/CSS-only, wording unchanged); HP-DEF-03 is optional. Re-run a spot check at 1280px and
390px afterwards (K2 Pro row, First-run step 02, caption spacing).
