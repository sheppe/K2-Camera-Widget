# K2 Camera Widget — homepage design spec (GitHub Pages)

**Status:** Final for implementation · **Owner:** ux-designer · **Round:** 11
**Reference implementation:** [`homepage-mock.html`](homepage-mock.html) — a single self-contained
file (inline CSS, inline SVG icon sprite, no JS). It references `../../../assets/logo.svg` and
`../../../assets/screenshot-live.png` because it lives under `docs/goal/design/`. The deployed copy
goes in `site/` (see §0).

**Visual concept:** a dark "viewfinder / instrument panel" for a technical audience. Breeze-blue
accents carried over from the logo, mono eyebrow labels and step numbers, a framed live screenshot
with subtle viewfinder corner brackets, and one calm blue glow. No hype, no motion loops, no
external requests.

---

## 0. Site porting notes

- Target: `site/index.html` served at `https://sheppe.github.io/K2-Camera-Widget/`.
- Copy `assets/logo.svg` → `site/assets/logo.svg` and `assets/screenshot-live.png` →
  `site/assets/screenshot-live.png`; in `site/index.html` change the three asset URLs from
  `../../../assets/…` to `assets/…` (header logo, hero screenshot, footer logo, favicon).
- CSS may stay inline (exactly like the mock) or move to `site/style.css`; if moved, keep the same
  cascade and custom-property names. No JavaScript is required by the design.
- Document shell: `<html lang="en">`, `<meta charset="utf-8">`,
  `<meta name="viewport" content="width=device-width, initial-scale=1">` (never add
  `maximum-scale`/`user-scalable=no`), `<meta name="color-scheme" content="dark">`,
  `<meta name="theme-color" content="#080b11">`,
  `<link rel="icon" href="assets/logo.svg" type="image/svg+xml">`.
- `body id="top"` is the target of the brand link; `<main id="main">` is the skip-link target.
- The mock is the source of truth for markup order, class names, and exact copy.

---

## 1. Page structure

One page, six bands, in this order:

| # | Section | Element / id | Purpose | Contents |
|---|---|---|---|---|
| 0 | Skip link | `<a class="skip-link" href="#main">` | Keyboard bypass | First focusable element; hidden until focused |
| 1 | Header | `<header class="site-header">` | Identity + wayfinding | Brand link (logo mark 28px + wordmark) → `#top`; nav `aria-label="Primary"`: Features, How it works, Install, Compatibility, GitHub (external icon) |
| 2 | Hero | `<section class="hero">` | Say what it is, show it, offer one primary action | Eyebrow, H1, lead, primary CTA (direct `.plasmoid` download), secondary CTA (`#install`), meta line (version · licence · platform), framed screenshot + caption |
| 3 | Features | `#features` | Capability overview | Section header + 6-card grid (3×2 desktop, 2×3 tablet, 1×6 mobile) |
| 4 | How it works | `#how-it-works` (band) | Technical credibility without a wall of prose | Left: section header + 3 numbered steps. Right: "Status bar states" panel (7-row `<dl>`) |
| 5 | Install | `#install` | Get the widget running | Section header; two option cards (A: release package, B: from source) each with a code block; centered KDE Store status line; "First run" 3 steps; troubleshooting callout |
| 6 | Compatibility and requirements | `#compatibility` (band) | Set expectations honest to the compat matrix | Section header; two panels (Printers list, Requirements list); section footnote linking to the repository |
| 7 | Footer | `<footer class="site-footer">` | Links + legal | Brand block + blurb, project links (GitHub, Releases, Issues, License), copyright + licence line, Creality disclaimer |

Alternating rhythm: hero/features/install/footer on `--bg`; How it works and Compatibility on
`--bg-band` with 1px hairline borders top and bottom.

---

## 2. Design tokens

All values below are the exact custom properties used in the mock (`:root`).

### 2.1 Colour palette

| Token | Value | Role |
|---|---|---|
| `--bg` | `#080b11` | Page background |
| `--bg-band` | `#0a0f17` | Alternating section band |
| `--surface` | `#0f1620` | Cards, panels |
| `--surface-2` | `#141d29` | Code blocks, inline code chips |
| `--hairline` | `#151c26` | Section/panel dividers (decorative) |
| `--border` | `#202b3a` | Card/panel/code borders (decorative) |
| `--border-strong` | `#2f3f55` | Reserved for hover/borders on dark surfaces (not used on non-interactive cards) |
| `--border-interactive` | `#4d6484` | Secondary button outline (UI component boundary) |
| `--text` | `#e8eef5` | Headings, primary text |
| `--text-soft` | `#c2cddb` | Hero lead, emphasised caption words, "Off" state |
| `--text-muted` | `#a9b6c6` | Body copy, nav/footer links, panel rows |
| `--text-faint` | `#8f9cae` | Captions, meta line, footnotes, legal |
| `--accent` | `#7cbcff` | Links, icons, bullets, callout accent, skip-link fill |
| `--accent-bright` | `#a3cffb` | Link hover |
| `--eyebrow` | `#6db3f8` | Mono eyebrow labels, step numerals |
| `--brand` | `#1b86e0` | Breeze blue (sampled from the logo; no raw CSS use beyond the logo asset) |
| `--brand-deep` | `#0a3f7d` | Logo gradient end (asset only) |
| `--live` | `#58dfa0` | Live state + "live-validated" text (matches the viewer's live status colour) |
| `--state-warn` | `#ffbd59` | Connecting…, Stalled — recovering, Reconnecting… (matches viewer) |
| `--state-error` | `#ff7373` | Offline — retrying, Error (matches viewer) |
| `--focus` | `#8cc8ff` | `:focus-visible` outline |

**Gradient usage (only these three):**

1. Logo asset only: `#1b86e0 → #0a3f7d` (baked into `logo.svg`; do not recreate in CSS).
2. Page backdrop (on `body`, two radial gradients, `background-repeat: no-repeat`, no fixed
   attachment):
   - `radial-gradient(1100px 680px at 82% -8%, rgba(27,134,224,0.16), transparent 62%)`
   - `radial-gradient(720px 520px at -12% 14%, rgba(10,63,125,0.22), transparent 65%)`
3. Screenshot frame border (1px padding on `.shot-frame`):
   `linear-gradient(155deg, rgba(124,188,255,0.42), rgba(255,255,255,0.08) 28%, rgba(255,255,255,0.05) 64%, rgba(88,223,160,0.25))`

Buttons are solid fills (no gradient text, no gradient buttons). Header uses translucent
`rgba(8,11,17,0.82)` + `backdrop-filter: blur(14px) saturate(1.4)` (with `-webkit-` prefix); inside
`@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)))` fall back to
solid `--bg`.

**Status colours on the page are text labels first.** State names in the status panel always carry
their word ("Live", "Error", …); colour is never the only carrier of meaning. Do not add a pulsing
"live" dot to the page — the only live-green dot is the one baked into the logo asset.

### 2.2 Typography

| Token | Value |
|---|---|
| `--font-sans` | `system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", Cantarell, Ubuntu, "Liberation Sans", "Helvetica Neue", Arial, sans-serif` |
| `--font-mono` | `ui-monospace, "JetBrains Mono", "Cascadia Code", "SF Mono", Menlo, Consolas, "Liberation Mono", "DejaVu Sans Mono", monospace` |

No webfonts, no `@font-face`, no external font requests. Base: `font-size: 1rem` (16px),
`line-height: 1.65`.

| Role | Size | Weight | Line-height | Notes |
|---|---|---|---|---|
| Eyebrow / path label | 0.75rem (12px) | 600 | 1.4 | Mono, uppercase, `letter-spacing: 0.14em` (path label `0.12em`), colour `--eyebrow` |
| H1 (hero) | `clamp(2.375rem, 1.55rem + 3.1vw, 3.625rem)` (38–58px) | 700 | 1.04 | `letter-spacing: -0.025em`, margin-top 14px |
| Hero lead | `clamp(1.0625rem, 1rem + 0.35vw, 1.1875rem)` (17–19px) | 400 | 1.62 | `--text-soft`, max-width 46ch, margin-top 20px |
| H2 (section) | `clamp(1.75rem, 1.45rem + 1.25vw, 2.5rem)` (28–40px) | 700 | 1.12 | `letter-spacing: -0.02em` |
| Section intro | 1.0625rem (17px) | 400 | 1.65 | `--text-muted`, max-width 62ch, margin-top 16px |
| Card / step H3 | 1.0625rem (17px) | 600 | 1.35 | `letter-spacing: -0.005em` (card), margin-bottom 8px (6px in steps) |
| Path H3 | 1.25rem (20px) | 600 | 1.3 | Install option cards |
| Panel H3 | 1rem (16px) | 600 | 1.4 | Status bar states, Printers, Requirements |
| First-run / callout H3 | `clamp(1.25rem, 1.15rem + 0.4vw, 1.5rem)`; callout 0.9375rem (15px) | 600 | 1.25 / 1.4 | |
| H4 (first-run steps) | 0.9375rem (15px) | 600 | 1.35 | Margin-bottom 6px |
| Body / card / step copy | 0.9375rem (15px) | 400 | 1.62–1.65 | `--text-muted` |
| Panel row copy (`dd`, models note) | 0.875rem (14px) | 400 | 1.5 | `--text-muted` |
| Small / captions / notes | 0.8125rem (13px) | 400 | 1.5–1.65 | `--text-faint` |
| Meta line | 0.8125rem (13px) | 400 | 1.5 | `--text-faint`, middot separators |
| Step numerals | 0.75rem (12px) | 600 | — | Mono, `--eyebrow`; chip 32×28px radius 8px (How it works), bare text (First run) |
| Code block | 0.8125rem (13px) | 400 | 1.75 | Mono, `--code-text` `#d7e3f0`, on `--surface-2` |
| Inline code | 0.875em | 400 | inherit | Mono, `#b8d8f8`, background `--surface-2`, padding `.1em .36em`, radius 6px |
| Button label | 0.9375rem (15px) | 600 | 1 | |
| Nav / footer links | 0.875rem (14px); footer bottom 0.8125rem (13px) | 500 / 400 | — | |

Minimum text size on the page: 12px (uppercase mono eyebrows/step numerals only). Body copy is
never below 13px. `h1–h4` use `text-wrap: balance`; `p` and the figcaption use
`text-wrap: pretty`.

### 2.3 Spacing, container, radii

- **Spacing scale (4px base):** 4, 8, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 40, 44, 46, 48,
  56, 64, 72, 88, 104. Section rhythm: `padding-block: clamp(64px, 8.5vw, 104px)` (hero:
  `padding-top: clamp(44px, 6vw, 88px)`, `padding-bottom: clamp(56px, 8vw, 104px)`).
  Section header block: `max-width: 760px`, `margin-bottom: clamp(32px, 4vw, 48px)`.
- **Container (`.wrap`):** `max-width: 1120px; margin-inline: auto; padding-inline: clamp(20px, 5vw, 32px)`.
- **Radii:** `--radius-sm: 8px` (skip link, step chips, brand focus), `--radius-md: 12px` (code
  blocks, callout), `--radius-lg: 16px` (cards, panels), `--radius-frame: 19px` (screenshot outer;
  image 18px), buttons 10px, icon tiles 10px, inline code 6px, square requirement bullets 2px,
  `--radius-pill: 999px` (reserved; unused in the mock).

### 2.4 Shadows / glow

- Screenshot frame: `box-shadow: 0 30px 80px -30px rgba(0,0,0,0.85), 0 0 110px -28px rgba(27,134,224,0.55)`.
- Primary button: `box-shadow: 0 10px 28px -14px rgba(74,168,255,0.7)`.
- Cards, panels and code blocks are flat (border only, no shadow, no hover lift — they are not
  interactive).
- No other shadows or blurs. Header blur is described in §2.1.

### 2.5 Buttons and links

| Variant | Rest | Hover | Active | Focus |
|---|---|---|---|---|
| Primary `.btn-primary` | bg `#4aa8ff`, text `#06121d`, no border, radius 10px, min-height 46px, padding 0 20px, gap 8px, 15px/600, download icon 18px | bg `#68b8ff` | bg `#3b98ef` | `outline: 2px solid var(--focus); outline-offset: 2px` |
| Secondary `.btn-secondary` | bg `#111926`, border 1px `#4d6484`, text `#e8eef5` | bg `rgba(124,188,255,0.08)`, border `--accent`, text `--text` | — | same as primary |
| Text link `.text-link` | 14px/500 accent, external-arrow icon 14px, min-height 28px, padding 4px 0 | accent-bright + full underline | — | standard focus ring |
| Inline prose links | accent, 1px underline `rgba(124,188,255,0.45)`, `text-underline-offset: 0.18em` | accent-bright, underline `currentColor` | — | standard focus ring |

- Global focus: `:focus-visible { outline: 2px solid #8cc8ff; outline-offset: 3px; }` (buttons and
  `<pre>` use `outline-offset: 2px`). Never use `outline: none` without a replacement.
- Nav links: 14px/500, `--text-muted`, padding 6px 0, no underline; hover `--text`. GitHub entry is
  `--text` with a 14px external-link icon (`aria-hidden`). Brand: 15px/600 `--text`.
- Footer links: 14px, `--text-muted`, subtle underline, padding 6px 0 (≥ 28px tall target), hover
  `--text`.
- External links open in the same tab (no `target="_blank"` anywhere). No icon-only links.
- Skip link: fixed 12px/12px, z-index 100, bg `--accent`, text `#06121d`, 15px/600, radius 8px,
  padding 10px 16px, `transform: translateY(-200%)`; `:focus-visible { transform: translateY(0) }`.
- Under 480px, hero CTAs stretch to full width (`flex: 1 1 100%`); the install-card button stays
  content-width.

### 2.6 Code snippet style

- `<pre>`: `margin-top: 16px; padding: 15px 14px; background: var(--surface-2); border: 1px solid
  var(--border); border-radius: 12px; overflow-x: auto; font: 13px/1.75 var(--font-mono); color:
  #d7e3f0; tab-size: 2`. No line numbers, no syntax highlighting, no copy button (no JS).
- Every `<pre>` is `tabindex="0" role="region"` with a descriptive `aria-label` so keyboard users
  can scroll it: `"Release package install command"`, `"Source install commands"`.
- Commands are copied verbatim from the README. Long commands wrap with a backslash continuation
  (`kpackagetool6 --type Plasma/Applet --install \` + newline + two-space indent); never let the
  shell wrap a command on its own. `pre` scrolls horizontally only when it must (mobile widths);
  at ≥ 1160px both blocks fit without scrolling.
- Inline code: `#b8d8f8` on `--surface-2`, radius 6px, `0.875em` mono.
- Option A card description mentions archive contents in inline code: `metadata.json`,
  `contents/`.

---

## 3. Layout specs per section

Global breakpoints used by the mock (mobile-first):

| Breakpoint | What changes |
|---|---|
| max 479px | Hero CTA buttons full width |
| min 480px | Status rows become 2 columns: `minmax(118px, 38%) 1fr`, gap 14px, baseline |
| max 639px | Card and panel padding 20px (from 24px) |
| min 640px | Feature cards 2 columns, gap 18px |
| max 719px | Header anchor links hidden (brand + GitHub remain); screenshot corner brackets hidden; hero figure centered |
| min 820px | First-run steps 3 columns, gap 28px |
| min 860px | Compatibility panels 2 columns, gap 20px, equal heights (`align-items: stretch`) |
| min 900px | Hero 2 columns: `minmax(0, 0.88fr) minmax(0, 1.12fr)`, gap `clamp(40px, 5vw, 56px)`, `align-items: center` |
| min 960px | Feature cards 3 columns, gap 20px |
| min 980px | How-it-works 2 columns: `minmax(0, 1.05fr) minmax(0, 0.95fr)`, gap `clamp(40px, 5vw, 56px)`, `align-items: start` |
| min 1160px | Install option cards 2 columns, gap 20px (below that they stack full width so code never scrolls on desktop/tablet) |

Rules: every grid/flex child that contains a `<pre>` or long content gets `min-width: 0`, and all
grid column templates use `minmax(0, 1fr)` so nothing forces horizontal page scroll. `html {
scroll-behavior: smooth; scroll-padding-top: 92px; }` keeps anchor targets clear of the 64px
sticky header.

### 3.1 Header

- Sticky top 0, z-index 40, `min-height: 64px`, border-bottom 1px `--hairline`, translucent
  `--bg` + blur (solid fallback).
- Inner: `.wrap` flex, space-between, gap 16px: brand (28px logo + 15px wordmark) left; nav
  (24px column gap, `clamp(16px, 2.2vw, 24px)`) right.
- Mobile (≤ 719px): only brand + GitHub link; anchor links hidden. No hamburger, no JS.

### 3.2 Hero

- Two columns ≥ 900px (copy left, figure right); stacks below 900px with copy first, figure
  after (grid gap `clamp(40px, 6vw, 60px)`).
- Copy column order: eyebrow → H1 → lead → CTA row → meta list.
  - CTA row: flex wrap, gap 12px, margin-top 30px; primary "Download .plasmoid" (18px download
    icon, `aria-hidden`) → direct asset URL; secondary "Install from source" → `#install`.
  - Meta list: margin-top 26px, 13px `--text-faint`, middot separators via
    `li:not(:last-child)::after`, wraps freely (`flex-wrap: wrap`; at 320px it becomes multiple
    rows without overflow).
- **Logo:** displayed only in the header (28×28) and footer (24×24), rendered from
  `assets/logo.svg`; the SVG already contains the rounded badge, gradient, brackets, monogram and
  green dot. Do not restyle, recolour, or recreate it. It is decorative in both places
  (`alt=""`) because the wordmark sits next to it in the same link.
- **Screenshot figure (`.shot`):** `max-width: 640px; margin: 0` (centered below 720px, left
  aligned on desktop).
  - `.shot-frame`: `padding: 1px`, radius 19px, gradient border (§2.1), glow shadow (§2.4).
  - `<img>`: real asset `screenshot-live.png`, intrinsic `width="905" height="635"` attributes,
    `width: 100%; height: auto; border-radius: 18px; background: #05070a`.
  - **Viewfinder corner brackets:** `.shot-frame::after`, `inset: -12px`, pointer-events none,
    eight `linear-gradient(...) no-repeat` layers drawing four 22×2px L-corners in
    `rgba(124,188,255,0.5)` sitting 12px outside the frame. Hidden ≤ 719px.
  - **Caption (`.shot figcaption`):** margin-top 16px, `max-width: 58ch`, 13px/1.55
    `--text-faint`; the words **Camera**, **Live**, **Set IP…** are `<strong>` in `--text-soft`
    (600). Left-aligned with the image.
- No extra badges, chips, "LIVE" overlays, or fake window chrome around the screenshot.

### 3.3 Features

- Section header (eyebrow, H2, intro) left-aligned, max-width 760px.
- `<ul class="cards" role="list">`; 1 col base gap 16px → 2 cols ≥ 640px → 3 cols ≥ 960px.
- Card: `--surface`, 1px `--border`, radius 16px, padding 24px (20px ≤ 639px), `min-width: 0`.
  Static — **no hover state** (cards are not clickable).
- Card internals: icon tile 40×40px, radius 10px, `rgba(124,188,255,0.10)` fill,
  `rgba(124,188,255,0.22)` 1px border, 21px stroke icon in `--accent`, margin-bottom 18px → H3 →
  body. Icons (inline `<symbol>` sprite, 24px viewBox, stroke 1.7, round caps/joins, `aria-hidden`):
  camcorder, power, refresh, alert triangle, sliders, layout grid.
- Equal row heights are accepted (CSS grid stretch); copy lengths are tuned so card 5 is ≤ 5
  lines at 1440px.

### 3.4 How it works (band)

- ≥ 980px: left column (section header + `<ol class="steps">`) / right column
  (`<div class="panel">` status list). Below 980px: header, steps, then panel (gap 40px).
- Steps: `<ol role="list">`, margin-top 30px, gap 24px; each `<li class="step">` has
  `padding-left: 46px`; a 32×28px mono number chip "01/02/03" absolutely positioned at left
  (border `rgba(124,188,255,0.28)`, fill `rgba(124,188,255,0.08)`, radius 8px, `aria-hidden="true"`
  because the `<ol>` already conveys order), H3 + body. Body may contain inline `<code>`
  (`webrtc_local`, `videoInfo.videoEncryption`).
- Status panel: “panel” card, padding 24px (20px ≤ 639px). H3 + 13px note, then
  `<dl class="states">` margin-top 18px. Each row is a `<div class="state-row">` inside the `<dl>`
  with `<dt>` state (mono 13px/600) and `<dd>` meaning (14px/1.5 muted), padding 11px 0,
  border-top 1px `--hairline`. State name colours: `Off` `--text-soft`; `Connecting…`,
  `Stalled — recovering`, `Reconnecting…` `--state-warn`; `Live` `--live`; `Offline — retrying`,
  `Error` `--state-error`. Rows stack (dt over dd) below 480px.
- The status strings are exact widget states from the README; do not reword them.

### 3.5 Install

- Section header, then `.install-grid` (1 col gap 18px; 2 cols ≥ 1160px, gap 20px).
- Option card (`.path`): `--surface`, 1px border, radius 16px, padding `clamp(20px, 2.4vw, 24px)`,
  flex column, `min-width: 0`. Order: mono path label ("OPTION A" / "OPTION B") → H3 → paragraph →
  `<pre>` → `.path-actions` (`margin-top: auto; padding-top: 20px;` so both cards' footers align
  at the bottom).
  - Card A actions: primary button "Download .plasmoid" (direct asset URL) + text link
    "Releases on GitHub" (releases/latest, 14px external icon).
  - Card B actions: 13px manual-equivalent note with inline `<code>`.
- `.store-note`: centered 13px `--text-faint` line under the grid, margin-top 20px.
- First run block: margin-top `clamp(48px, 6vw, 72px)`; H3 "First run";
  `<ol class="run-steps" role="list">` margin-top 24px; 1 col → 3 cols ≥ 820px (gap 24/28px). Each
  step: `border-top: 1px solid var(--border)`, padding-top 18px; mono numeral ("01"…"03",
  `aria-hidden`), H4, 15px body with inline code.
- Callout (`.callout`, `<aside aria-labelledby="troubleshoot-title">`): margin-top 32px; padding
  18px 20px; `background: rgba(124,188,255,0.06)`; border 1px `rgba(124,188,255,0.18)`; border-left
  3px `--accent`; radius 12px; flex gap 14px with a 20px info icon (`aria-hidden`) and H3 + 14px
  paragraph. The `strong` "Connection mode → Token (newer firmware)" is `--text`.

### 3.6 Compatibility and requirements (band)

- Section header, then `.compat-grid`: 1 col gap 18px → 2 equal-height columns ≥ 860px, gap 20px.
- Panels are the same `.panel` style as §3.4 (padding 24px, 20px ≤ 639px).
  - **Printers:** H3 + `<ul class="models" role="list">` (margin-top 14px). Rows are a 2-col grid
    `5.25rem 1fr`, gap 14px, baseline, padding 12px 0, border-top `--hairline`. Model name 15px/600
    `--text`; note 14px/1.5 `--text-muted`; the phrase "live-validated on firmware 1.0.0" is
    `--live` with a non-breaking space between "firmware" and "1.0.0".
  - **Requirements:** H3 + `<ul class="req-list" role="list">` (margin-top 14px, gap 14px). Items
    get `padding-left: 20px` and a 6×6px square `--accent` bullet at left 2px / top 0.6em
    (`::before`, radius 2px). 15px/1.62 muted with a 600 `--text` lead-in.
- Section footnote (`.section-foot`) sits **below both panels**, margin-top 22px, 13px
  `--text-faint`, with the inline "repository" link.

### 3.7 Footer

- `border-top: 1px solid var(--hairline)`, padding 48px top / 40px bottom.
- Top row: flex wrap, space-between, gap 28px 40px.
  - Brand block (max-width 340px): brand link (24px logo + wordmark, margin-bottom 12px) + 14px
    `--text-faint` blurb.
  - Project links `<nav aria-label="Project links">`: GitHub, Releases, Issues, License — flex
    wrap, gap 10px 24px, 14px.
- Bottom row: margin-top 32px, padding-top 22px, border-top hairline, flex wrap space-between, gap
  8px 28px, 13px/1.55 `--text-faint`; the Creality disclaimer is promoted to `--text-muted`.
- No back-to-top button, no social icons, no newsletter/analytics, no third-party badges.

---

## 4. Copy deck (final wording, paste-ready)

Typographic conventions to preserve exactly: curly apostrophes (`’`) in visible copy; true ellipsis
(`…`) in UI labels (`Set IP…`, `Connecting…`, `Add Widgets` has **no** ellipsis); em dashes (`—`)
with spaces; multiplication sign (`×`) in `1280×720`; arrows (`→`); middot (`·`); `©`; non-breaking
space between `firmware` and `1.0.0`. The `<meta name="description">` uses an ASCII apostrophe.

### Head / meta

- `<html lang="en">`
- `<title>`: `K2 Camera Widget — K2-series printer camera for KDE Plasma 6`
- `<meta name="description">`: `KDE Plasma 6 widget that shows a Creality K2-series printer's built-in camera live over your LAN, with a real on/off switch and no cloud or account.`
- `<meta name="color-scheme" content="dark">`
- `<meta name="theme-color" content="#080b11">`
- Favicon: `assets/logo.svg` (`type="image/svg+xml"`)

### Links (the only external destinations permitted)

| Label / usage | URL |
|---|---|
| Brand, nav "GitHub", footer "GitHub", "repository" footnote | `https://github.com/sheppe/K2-Camera-Widget` |
| "Releases on GitHub", footer "Releases" | `https://github.com/sheppe/K2-Camera-Widget/releases/latest` |
| "Download .plasmoid" (hero + Option A) | `https://github.com/sheppe/K2-Camera-Widget/releases/latest/download/com.github.k2camerawidget.plasmoid` |
| Footer "Issues" | `https://github.com/sheppe/K2-Camera-Widget/issues` |
| Footer "License" | `https://github.com/sheppe/K2-Camera-Widget/blob/main/LICENSE` |

In-page anchors: `#top`, `#main`, `#features`, `#how-it-works`, `#install`, `#compatibility`.
**No** KDE Store URL or badge. The only KDE Store reference is the single line:
`A KDE Store listing is planned; it is not published yet.`

### Document chrome

- Skip link: `Skip to content`
- Brand (header and footer): `K2 Camera Widget`
- Primary nav: `Features` · `How it works` · `Install` · `Compatibility` · `GitHub`
- Footer nav: `GitHub` · `Releases` · `Issues` · `License`

### Hero

- Eyebrow: `KDE Plasma 6 widget`
- H1: `K2 Camera Widget`
- Lead: `A live view of your Creality K2-series printer’s camera, on your Plasma desktop. Video comes straight from the printer over your LAN — no cloud, no Creality account, nothing installed on the printer.`
- Primary CTA: `Download .plasmoid` (with download icon, `aria-hidden`)
- Secondary CTA: `Install from source` (→ `#install`)
- Meta items: `v0.1.0` · `GPL-2.0-or-later` · `Plasma 6, X11 & Wayland`
- Screenshot `alt`: `K2 Camera Widget showing a live view of a 3D printer’s chamber, with the Camera switch on and the status bar showing Live and Set IP…`
- Screenshot `width="905" height="635"`
- Caption: `Live view of the printer chamber: Camera switch on, status bar showing Live and the always-available Set IP… button.` (`Camera`, `Live`, `Set IP…` in `<strong>`)

### Features

- Eyebrow: `Features`
- H2: `A small widget that owns the whole session`
- Intro: `The widget embeds a self-contained viewer and speaks the printer’s WebRTC signalling directly. Everything below happens in the widget itself.`

1. **`Local 1280×720 H.264`** — `Video comes straight from the printer’s built-in WebRTC service over the LAN. No cloud, no Creality account, nothing installed on the printer.`
2. **`A real on/off switch`** — `Off closes the WebRTC session, so the printer stops streaming. On opens a fresh session — including a fresh video token on token-era firmware, detected automatically.`
3. **`Recovers from stalls`** — `A decoded-frame freshness watchdog and byte-rate stats detect a frozen or silent feed, tear the session down, and reconnect with capped backoff.`
4. **`Terminal errors stay put`** — `No H.264 decoder, a rejected token, or repeated no-media attempts stop retrying and stay in Error until you act.`
5. **`Set IP… is always there`** — `The status bar keeps a Set IP… button. Its overlay opens prefilled with the stored address, and saving applies it immediately — reconnecting a live session or clearing a terminal error.`
6. **`Native Plasma widget`** — `Add it from Add Widgets, move and snap it in Edit Mode, and resize it like any other Plasma widget.`

### How it works

- Eyebrow: `How it works`
- H2: `One WebRTC session, straight to the printer`
- Intro: `The widget is a QML Plasmoid hosting a self-contained HTML/JS viewer in a QtWebEngineView. The viewer speaks the printer’s WebRTC signalling directly; video then flows over your LAN.`

1. **`Open a session`** — `Flipping the Camera switch opens one WebRTC session at a time. The viewer shapes an SDP offer to what the firmware expects, base64-encodes it as JSON, and POSTs it to the printer’s webrtc_local endpoint.` (`webrtc_local` in `<code>`)
2. **`Match the firmware`** — `On token-era firmware — detected from the videoInfo.videoEncryption feature flag on the printer’s telemetry channel — the viewer first requests a temporary video token and includes it in the signalling request. Auto detect handles both; Token and Legacy can be forced in Configure.` (`videoInfo.videoEncryption` in `<code>`)
3. **`Keep the feed honest`** — `The frame-freshness watchdog and inbound byte-rate stats guard the stream. A stall tears the session down and reconnects with jittered exponential backoff — 1 s doubling to a 30 s cap, reset after 30 s of healthy video. Switch off and the peer connection closes.`

**Status bar states panel**

- Heading: `Status bar states`
- Note: `What the status bar reports, from first click to terminal error.`
- Rows (term — description):
  - `Off` — `Camera switch is off; no session is open.`
  - `Connecting…` — `Opening a session or waiting for video.`
  - `Live` — `Video is flowing.`
  - `Stalled — recovering` — `No fresh frames; the session is torn down and reconnected.`
  - `Reconnecting…` — `Waiting out reconnect backoff after a stall or dropped connection.`
  - `Offline — retrying` — `Printer unreachable, or the connection failed before media; retries continue with backoff.`
  - `Error` — `Terminal problem — no H.264 decoder, rejected token or signalling, or no media after 3 attempts. Stops retrying until the cause is fixed and the camera is switched on again.`

### Install

- Eyebrow: `Install`
- H2: `Install the widget`
- Intro: `Use the release package, or clone the repository and install from source. Either way, the widget then appears in Add Widgets.`

**Option A — Release package**

- Path label: `Option A`
- H3: `Release package`
- Body: `Download the latest .plasmoid archive and install it with kpackagetool6. The archive holds metadata.json, contents/ and the LICENSE. If a copy is already installed, use --upgrade instead of --install.` (`.plasmoid`, `kpackagetool6`, `metadata.json`, `contents/`, `--upgrade`, `--install` in `<code>`)
- Code block (aria-label `Release package install command`):

  ```
  kpackagetool6 --type Plasma/Applet --install \
    com.github.k2camerawidget.plasmoid
  ```

- Button: `Download .plasmoid` (primary, download icon)
- Text link: `Releases on GitHub` (external icon)

**Option B — From source**

- Path label: `Option B`
- H3: `From source`
- Body: `Clone the repository and run the install script. It rebuilds the viewer and installs the widget with kpackagetool6, upgrading an existing copy.` (`kpackagetool6` in `<code>`)
- Code block (aria-label `Source install commands`):

  ```
  git clone https://github.com/sheppe/K2-Camera-Widget.git
  cd K2-Camera-Widget
  ./scripts/install.sh
  ```

- Note: `Manual equivalent: ./scripts/sync-viewer.sh, then kpackagetool6 --type Plasma/Applet --install src/plasmoid.` (`./scripts/sync-viewer.sh` and the `kpackagetool6 …` command in `<code>`)

**Store note:** `A KDE Store listing is planned; it is not published yet.`

**First run**

- H3: `First run`
1. **`Add the widget`** — `Add K2 Camera Widget from Add Widgets, then move and resize it like any other Plasma widget.`
2. **`Set the printer IP`** — `Click Set IP… in the status bar and enter the printer’s LAN address — for example 192.168.1.50, without http:// or a port. Until then, the status bar shows Set printer IP to start.` (`192.168.1.50`, `http://`, `Set printer IP to start` in `<code>`)
3. **`Turn the camera on`** — `Flip the Camera switch. The status bar goes Off → Connecting… → Live; switching off closes the session and returns to Off.`

**Callout**

- Heading: `If the feed does not start`
- Body: `Check the printer IP and that the printer is on the same LAN, then try Connection mode → Token (newer firmware) in Configure. Right-click the widget → Configure also holds auto-reconnect and video fit (Contain or Cover).` (`Connection mode → Token (newer firmware)` in `<strong>`)

### Compatibility and requirements

- Eyebrow: `Compatibility and requirements`
- H2: `The K2 family, on Plasma 6`
- Intro: `K2, K2 Plus and K2 Pro share the WebRTC protocol. Live validation was done on a K2 Pro; K2 SE is unconfirmed.`
- **Printers** panel rows:
  - `K2` — `Shares the WebRTC protocol`
  - `K2 Plus` — `Shares the WebRTC protocol`
  - `K2 Pro` — `Shares the WebRTC protocol · live-validated on firmware 1.0.0` ("live-validated on firmware 1.0.0" in `--live`, `firmware 1.0.0` non-breaking)
  - `K2 SE` — `Unconfirmed`
- **Requirements** panel items (`<strong>` lead-ins shown in bold):
  - **`KDE Plasma 6`** ` on X11 or Wayland — verified on Plasma 6.8.4 / Qt 6.12 (Wayland).`
  - **`QtWebEngine`** ` at runtime with H.264 decode support — if there is no H.264 WebRTC decoder, the widget reports an error instead of showing a black screen.`
  - **`A Creality K2-series printer`** ` on the same LAN.`
- Section footnote: `Protocol notes and the full compatibility matrix live in the repository.` ("repository" is the link)

### Footer

- Blurb: `Live view of a Creality K2-series printer camera for the KDE Plasma 6 desktop.`
- Copyright / licence: `© 2026 K2 Camera Widget contributors · GPL-2.0-or-later`
- Disclaimer (exact string): `Unofficial community project, not affiliated with or endorsed by Creality.`

---

## 5. Accessibility checklist

Target: WCAG 2.2 AA for the whole page; the palette clears AAA (7:1) for body copy where practical.

### 5.1 Contrast (measured from the token values)

| Foreground | Background | Ratio | Use |
|---|---|---|---|
| `--text` `#e8eef5` | `--bg` `#080b11` | 16.86:1 | Headings, body on page |
| `--text` | `--bg-band` `#0a0f17` | 16.44:1 | Headings on bands |
| `--text` | `--surface` `#0f1620` | 15.55:1 | Card/panel headings |
| `--text` | `--surface-2` `#141d29` | 14.53:1 | Text on code surfaces |
| `--text-soft` `#c2cddb` | `--bg` / `--bg-band` / `--surface` | 12.24 / 11.93 / 11.29:1 | Hero lead, caption strong, "Off" state |
| `--text-muted` `#a9b6c6` | `--bg` / `--bg-band` / `--surface` | 9.56 / 9.32 / 8.82:1 | Body copy, nav, model notes |
| `--text-faint` `#8f9cae` | `--bg` / `--bg-band` / `--surface` / `--surface-2` | 7.07 / 6.89 / 6.52 / 6.09:1 | Captions, meta, footnotes, legal |
| `--accent` `#7cbcff` | `--bg` / `--bg-band` / `--surface` / `--surface-2` | 9.84 / 9.60 / 9.08 / 8.48:1 | Links, icons |
| `--accent-bright` `#a3cffb` | `--bg` | 12.08:1 | Link hover |
| `--eyebrow` `#6db3f8` | `--bg` | 8.87:1 | Eyebrows, step numerals |
| `--live` `#58dfa0` | `--bg` / `--surface` | 11.70 / 10.79:1 | "Live", "live-validated…" |
| `--state-warn` `#ffbd59` | `--bg` / `--surface` | 11.89 / 10.97:1 | Connecting…, Stalled…, Reconnecting… |
| `--state-error` `#ff7373` | `--bg` / `--surface` | 7.46 / 6.88:1 | Offline — retrying, Error |
| `--focus` `#8cc8ff` | `--bg` / `--surface` | 11.09 / 10.23:1 | Focus ring (non-text ≥ 3:1) |
| `#06121d` (primary button ink) | `#4aa8ff` / `#68b8ff` / `#3b98ef` | 7.50 / 8.89 / 6.23:1 | Primary button rest / hover / active |
| `#b8d8f8` (inline code) | `--surface-2` `#141d29` | 11.49:1 | Inline code |
| `#d7e3f0` (code block) | `--surface-2` `#141d29` | 13.04:1 | Code blocks |
| `--btn-secondary-text` `#e8eef5` | `#111926` | > 14.5:1 | Secondary button label |
| `--border-interactive` `#4d6484` | `--bg` / `--surface` | 3.26 / 3.00:1 | Secondary button boundary (non-text ≥ 3:1) |

- Decorative borders (`--border` on cards/panels, `--hairline` dividers) and the inline-code chip
  background are non-essential and exempt from 1.4.11; they are never the only thing conveying
  information. The primary button's fill is 7.82:1 against the page background.
- Nothing relies on colour alone: state names are words, model validation is text ("live-validated…"
  / "Unconfirmed"), links are underlined in prose, buttons carry text labels + shape, focus is an
  outline (not just colour change).

### 5.2 Semantics, landmarks, headings

- One `<h1>` ("K2 Camera Widget"); section `<h2>`s; card/step/panel `<h3>`s; first-run steps
  `<h4>`. Heading levels never skip. Where a section starts with an eyebrow, the eyebrow is a `<p>`
  and the `<h2>` carries `id` + section `aria-labelledby`. Same pattern for panels
  (`aria-labelledby`) and the callout `<aside>`.
- Landmarks: `<header>` (banner), `<nav aria-label="Primary">`, `<main id="main">`, `<nav
  aria-label="Project links">`, `<footer>` (contentinfo). Only one `<main>`.
- Lists: every `<ul>`/`<ol>` with `list-style: none` keeps `role="list"` so Safari/VoiceOver
  announces it. Status rows use `<dl>` with `<div class="state-row">` wrappers (dt/dd pairs).
- Decorative SVGs (icon sprite, feature icons, button icons, external arrows, info icon, step
  numerals) are `aria-hidden="true"` / `focusable="false"` and carry no text alternative. The step
  numerals are `aria-hidden` because the `<ol>` conveys order.
- `<pre>` blocks: `tabindex="0" role="region" aria-label="…"` (labels in §4). No interactive
  elements inside. Inline `<code>` is used for literal UI strings/commands/IP examples.
- Language: `<html lang="en">`. No `target="_blank"`; no tabindex > 0; no keyboard traps; DOM order
  equals visual order at every breakpoint (hero copy before figure, steps before panel).

### 5.3 Images (alt text)

| Image | Attributes | Alt |
|---|---|---|
| Logo in header | `assets/logo.svg` `width="28" height="28"` | `alt=""` — decorative; the adjacent visible wordmark "K2 Camera Widget" is the accessible name of the same link. If the logo is ever placed without adjacent text, use `alt="K2 Camera Widget logo"`. |
| Screenshot in hero | `assets/screenshot-live.png` `width="905" height="635"` | `alt="K2 Camera Widget showing a live view of a 3D printer’s chamber, with the Camera switch on and the status bar showing Live and Set IP…"` |
| Logo in footer | `assets/logo.svg` `width="24" height="24"` | `alt=""` — same reasoning as header |

- The screenshot is wrapped in `<figure>` with a `<figcaption>`; the caption is the visible
  description and mentions the UI controls that matter (Camera switch, Live, Set IP…).
- Both images have explicit `width`/`height` attributes to prevent layout shift; the real asset is
  never replaced, retouched, or recreated in CSS/SVG.

### 5.4 Keyboard and focus

- First Tab stop is the skip link; it becomes visible at top-left on focus and jumps to `#main`.
- All interactive elements are native `<a>` elements with visible `:focus-visible` rings
  (`2px solid #8cc8ff`, offset 3px; 2px on buttons/pre). Focus ring must not be clipped (no
  `overflow: hidden` on containers holding links; code blocks only clip their own scrollable
  content and have offset 2px inside available padding).
- Sticky header: `scroll-padding-top: 92px` on `html` so anchor targets are never hidden behind the
  header after in-page navigation.
- Touch/pointer targets: buttons 46px min-height; nav/footer/text links padded to ≥ 28px tall
  (footer nav 6px padding → ~35px); inline links inside sentences are the only sub-24px targets
  (WCAG 2.2 target-size inline exception). Do not shrink them further.
- Horizontal-scrolling `<pre>` is focusable and labelled (see §5.2) so keyboard users can scroll it
  with arrow keys.

### 5.5 Motion and reflow

- No looping animations, no autoplay, no parallax, no scroll-triggered effects.
- Only motion: `scroll-behavior: smooth` and 150ms colour/border transitions on buttons/links.
  `@media (prefers-reduced-motion: reduce)` sets `scroll-behavior: auto` and forces
  transition/animation durations to 0.01ms. The page must be fully usable with motion disabled.
- Reflow: verified with zero horizontal page overflow at 1440, 1280, 1024, 768, 390 and 320 CSS px;
  all grids use `minmax(0, 1fr)` + `min-width: 0`; text containers have no fixed heights; zoom to
  400% at 1280px reflows like the 320px layout.
- Text spacing (WCAG 1.4.12): no fixed-height text boxes; increasing letter/word/line spacing does
  not clip content.

### 5.6 Forced colours / high contrast (implementation note)

Because focus is an `outline` and state names/icons are text or `currentColor`, the page remains
operable in forced-colours mode; avoid adding background-image-only affordances later.

---

## 6. Anti-patterns / do-not list

**Content and claims**

- Do NOT invent stats, benchmarks, testimonials, awards, user counts, "trusted by", or release
  dates. Only facts present in `README.md`, `docs/store-listing.md`, `docs/compat-matrix.md`,
  `docs/protocol.md`.
- Do NOT claim K2 SE support, do NOT say all K2 models were validated live (only K2 Pro, firmware
  1.0.0), do NOT add firmware versions beyond that.
- Do NOT link the KDE Store or show a "KDE Store" badge; only the single neutral planned line.
- Do NOT add screenshots we don't have (Set IP overlay mock, error screenshot, desktop wallpaper
  mockups) or stylise the real screenshot.
- Do NOT add emoji, exclamation marks, hype words ("blazing", "effortless", "powerful",
  "seamless"), or marketing headlines.
- Do NOT change the disclaimer string or the licence identifier.

**Links**

- No destinations beyond the five permitted GitHub URLs plus in-page anchors. No dead links, no
  placeholder `href="#"`, no `target="_blank"`, no link shorteners, no `http://` repo URLs.

**Network and assets**

- Zero external requests: no CDNs, webfonts, analytics, favicons from the internet, remote images,
  social embeds, or third-party scripts. Only `index.html` (+ optional `style.css`) and the two
  local assets (logo, screenshot).
- No JavaScript required for content, navigation, or layout; no copy-to-clipboard dependency.
- No rasterised text, no CSS-recreated logo, no recoloured logo, no extra logo variants.
- No icon fonts; icons are inline SVG only, `aria-hidden`, stroke ≤ 2px.

**Visual and interaction**

- No second theme / light-mode toggle; one dark scheme only.
- No gradient headings, no neon glows beyond the two specified (screenshot glow, primary button
  shadow, backdrop radials), no glassmorphism on cards, no animated background, no pulsing dots.
- No hover effects on non-clickable cards; no card-as-link pattern; no fake "live" indicator on the
  page.
- No new colours beyond §2.1 (in particular don't substitute brand `#1b86e0` for button fills —
  white-on-`#1b86e0` is only 3.8:1 and fails for the button label).
- No thin/light weights, no font sizes below 12px, no uppercase body copy, no all-caps headings.
- Never remove `:focus-visible` outlines; never use `outline: none`/`:focus { outline: 0 }` without
  an equivalent ring.
- No horizontal page scroll at any width; no `overflow-x: hidden` on `body` as a band-aid; no fixed
  pixel widths on containers/images; no `white-space: nowrap` on prose or code blocks (use
  `overflow-x: auto` + focusable pre instead).
- No sticky footer, no cookie banner, no modal, no scroll-jacking, no carousel.

---

## 7. Review checklist (for the built `site/` page)

I will verify the implementation against this spec by inspecting the built page at desktop,
tablet and mobile widths and by keyboard/DOM checks:

**Content**

- [ ] `<title>`, `<meta name="description">`, `lang="en"`, viewport (no `maximum-scale`),
      `color-scheme: dark`, `theme-color: #080b11`, favicon resolve to `assets/logo.svg`.
- [ ] Every heading, paragraph, CTA label, code command, status row, model row and footer line
      matches §4 verbatim (apostrophes, `…`, `—`, `×`, `→`, `·`, `©` included; `firmware 1.0.0`
      unbroken; `Set IP…`/`Connecting…` ellipses correct; `Add Widgets` without ellipsis).
- [ ] Footer contains `GPL-2.0-or-later` and the exact string `Unofficial community project, not
      affiliated with or endorsed by Creality.`
- [ ] KDE Store appears only as the one neutral planned line; no link or badge.
- [ ] No claim outside the allowed facts (models, validation, requirements, v0.1.0).

**Links and network**

- [ ] Every `href` is one of the five allowed GitHub URLs (§4), an in-page anchor that resolves to
      an existing `id`, or `#main`; no `target="_blank"`; no placeholder/dead links.
- [ ] Network panel shows only the page, optional `style.css`, `assets/logo.svg`,
      `assets/screenshot-live.png` (and favicon). Zero cross-origin requests.
- [ ] No `<script>` and no layout depending on JS.

**Visual system**

- [ ] Tokens in §2.1–2.4 applied exactly (bg/band/surface colours, borders, text tones, accent,
      live/warn/error, focus ring; system font stacks only; hero clamp; 1120px container; radii
      10/12/16/19px; the two glow shadows; backdrop radial gradients).
- [ ] Hero: two columns ≥ 900px (0.88fr/1.12fr), single column below with copy first; screenshot
      frame max 640px, 1px gradient border, glow, 18px image radius, corner brackets visible ≥ 720px
      and hidden below; caption with bold Camera / Live / Set IP…; CTAs stack full-width ≤ 479px.
- [ ] Header sticky 64px, translucent + blur (solid fallback), anchor links hidden ≤ 719px, brand
      + GitHub only; focus ring visible on all header links.
- [ ] Features grid 3/2/1 columns at ≥ 960 / ≥ 640 / below; 6 cards; 40px icon tiles; no hover
      state on cards.
- [ ] How it works band: 2 columns ≥ 980px; numbered chips 01–03; status panel with 7 rows, state
      colours per §3.4 and 2-column rows ≥ 480px.
- [ ] Install: option cards stack until ≥ 1160px; both `pre` blocks show no horizontal scrollbar at
      1440/1280px and the cards' footers align; code font 13px/1.75 on `--surface-2`; store note
      centered; first-run steps 3 columns ≥ 820px; callout with 3px accent left border + info icon.
- [ ] Compatibility: 2 equal-height panels ≥ 860px; model rows with `5.25rem 1fr`; validated phrase
      live green and unbroken; requirement bullets 6px accent squares; footnote below both panels.
- [ ] Footer per §3.7; legal lines visible; no extra items.

**Accessibility**

- [ ] Single `<h1>`; no skipped heading levels; section/panel/callout `aria-labelledby` wired.
- [ ] Landmarks present (header, primary nav, main, project-links nav, footer, aside callout).
- [ ] Skip link is the first Tab stop, appears on focus, and jumps to `main`.
- [ ] Logo `alt=""` in header/footer; screenshot alt exactly as §5.3; `width`/`height` present on
      both; figure/figcaption connected.
- [ ] `:focus-visible` ring visible (≥ 3:1 contrast) on every link, button, and `<pre>`; no element
      traps focus; tab order matches reading order.
- [ ] Anchor navigation lands with headings clear of the sticky header (`scroll-padding-top`).
- [ ] Each `<pre>` has `tabindex="0"`, `role="region"`, `aria-label`; scrolls with keyboard on
      mobile widths.
- [ ] Contrast pairs match §5.1 (spot-check computed styles on built page, not just stylesheet).
- [ ] `prefers-reduced-motion: reduce` emulation disables smooth scroll/transitions; no animation
      loops anywhere.
- [ ] Reflow/overflow: no horizontal page scroll at 1440, 1280, 1024, 768, 390, 320; text not
      clipped or overlapping; mobile meta list wraps; code blocks scroll only inside their frame.
- [ ] No colour-only meaning; statuses and model validation remain readable in greyscale.
- [ ] Items with `list-style: none` carry `role="list"`; decorative SVGs/icons are `aria-hidden`.

**Anti-pattern sweep**

- [ ] None of the §6 forbidden items present (no external assets, no light theme, no extra badges,
      no emoji, no hover-lift cards, no gradient headings, no `outline: none`, no placeholder
      links, no invented claims).
