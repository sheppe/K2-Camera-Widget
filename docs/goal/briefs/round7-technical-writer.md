# Brief — technical-writer — Round 7: bring documentation in line with the shipped widget

Repo: /home/sheppe/projects/K2-Camera-Widget   Branch: main
You are the Technical Writer for this project. This is a docs-only round: edit documentation, no code.

## Situation

The widget is no longer "planned" — it has been built, tested and verified live, and the owner is about to publish the repo on GitHub. The README (and likely other docs) still tell the old planning story (e.g. `Status: Planning … No release yet`, `Requirements (planned)`). Your job: make the public documentation true, complete and coherent for a v0.1.0 open-source reader, without inventing anything.

Everything you state must be checkable in this repo. Read before writing:
- `README.md`, `CONTRIBUTING.md`, `docs/PLAN.md`, `docs/protocol.md`, `docs/compat-matrix.md`, `.github/workflows/ci.yml`, `scripts/install.sh`, `scripts/sync-viewer.sh`
- `src/plasmoid/metadata.json` (Version 0.1.0, KPlugin Description, Id `com.github.k2camerawidget`, License MIT), `src/plasmoid/contents/ui/main.qml`, `src/plasmoid/contents/config/{config.qml,configGeneral.qml,main.xml}`, `src/viewer/*.mjs`, `tests/`, `docs/spec/*` (build record — read for facts; do not rewrite them)
- `docs/goal/**` and `docs/research/**` are TEAM-INTERNAL records: do not edit them and do not reference them from public docs.

## Verified facts you may rely on (re-verify what you quote)

- Runs as a KDE Plasma 6 widget (Plasmoid, package `com.github.k2camerawidget`, Plasma 6; verified on Plasma 6.8.4 / Qt 6.12 / Wayland).
- Live 1280×720 H.264 video of a Creality K2-series printer camera (K2, K2 Plus, K2 Pro share the WebRTC protocol — see docs/protocol.md and compat-matrix), direct over the LAN, no cloud, nothing installed on the printer.
- Real toggle: OFF closes the WebRTC session (printer stops streaming); ON connects with a fresh session (and fresh token on token-era firmware, detected automatically).
- Stall-proofing: decoded-frame freshness watchdog + byte-rate stats; a stalled feed is torn down and reconnected with capped backoff; terminal errors (no H.264, token rejected) stop retrying and persist as Error until the user acts.
- First run: status bar shows "Set printer IP to start" plus a **Set IP…** button → in-widget overlay to enter the printer's LAN IP (saved to the widget's config and applied live).
- Settings (Configure dialog, right-click the widget — right-click opens Configure directly): Printer IP, Connection mode (Auto detect / Legacy (port 8000) / Token (newer firmware)), Auto-reconnect, Video fit (Contain / Cover). Same keys: `printerIp`, `autoMode`, `autoReconnect`, `videoFit` (group General, see main.xml).
- Status bar states: Off, Connecting…, Live, Stalled — recovering, Reconnecting…, Offline — retrying, Error.
- Install: `scripts/install.sh` / `kpackagetool6 --type Plasma/Applet --install src/plasmoid`; packaged artifact is the zip `com.github.k2camerawidget.plasmoid` (metadata.json + contents at root); upgrade path uses `--upgrade`. CI is `.github/workflows/ci.yml` — read it for the exact checks (tests, qmllint, sync script, packaging).
- Dev: `scripts/sync-viewer.sh` generates `src/plasmoid/contents/ui/viewer.html` (gitignored single-file build of `src/viewer/*.mjs` + `viewer.html`); unit tests `node --test tests/` (19 passing); `qmllint` on the QML; standalone viewer: serve `src/viewer/` over http (e.g. `python3 -m http.server 8123 -d src/viewer`) and open `viewer.html` in a Chromium browser.
- Requirements: KDE Plasma 6 (X11 or Wayland), QtWebEngine (runtime), a K2-series printer on the same LAN. Qt 6.12 / Plasma 6.8.4 verified.
- Version 0.1.0, MIT license, unofficial community project not affiliated with/endorsed by Creality.

## Task

1. **README.md** — rewrite to the shipped state:
   - Accurate status line (v0.1.0, working; no "planned" language).
   - Quick start: install (both command paths), add widget, set IP (Set IP… button or Configure), flip switch. Expected status flow.
   - Features that actually exist (from the facts above; drop "planned" wording).
   - Requirements, how it works (2 short paragraphs), standalone viewer, development (sync script, tests, lint, CI, packaging).
   - Keep the honest disclaimer + license. No hype adjectives; short factual sentences.
   - Remove any claims you cannot verify in the repo.
2. **CONTRIBUTING.md** — check it matches the real workflow today (sync-viewer.sh before/after viewer edits, `node --test tests/`, `qmllint`, packaging zip, commit style if stated). Fix stale bits; keep concise.
3. **docs/PLAN.md** — it is the build plan; add a short "Status" header at the top saying the plan is implemented and shipped as v0.1.0 (date), and leave the plan's body as the historical record. Do not delete content.
4. **docs/compat-matrix.md / docs/protocol.md** — verify statements still match the code and test evidence; correct only what is wrong or misleading (model coverage, modes, endpoints). Minimal edits.
5. Do NOT touch: `src/**` code (docs only; `.md` in repo root/docs is your scope), `tests/**`, `scripts/**`, `docs/spec/**` bodies, `docs/goal/**`, `docs/research/**`, `.github/**`.

## Rules

- No personal or environment data in public docs: never include the owner's printer IP (192.168.86.58), hostnames, usernames or local paths like `/home/sheppe/...` — use example addresses like `192.168.1.50`.
- Don't reference team-internal files (`docs/goal/…`, `docs/research/…`, briefs, TEAM_LOG) from README/CONTRIBUTING.
- Only claims backed by repo content/verified facts above.
- Commit with explicit paths only, e.g. `git add README.md CONTRIBUTING.md docs/PLAN.md docs/compat-matrix.md docs/protocol.md && git commit -m "docs: update README and docs for shipped v0.1.0"`. Never `git add -A`.
- Write the files early; refine in place if budget runs short.

## Report

`STATUS: DONE|PARTIAL|BLOCKED`, `SUMMARY`, `FILES` (what changed in each), `EVIDENCE` (e.g. links checked / grep outputs that back kept claims), `QUESTIONS`, `NEXT` (+ commit hash).
