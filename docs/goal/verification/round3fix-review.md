# Round 3b review — re-verification of the consolidated fix round (3fix)

Reviewer: application-tester
Date: 2026-12-23
Repo: `/home/sheppe/projects/K2-Camera-Widget` (branch `main`)

Pinned state observed at review time:

- `HEAD` = `05af551dc6ee4e4ab2b3781454088092ab489498` (`docs: team log — fix round complete, re-verification dispatched`)
- Viewer fix commit: `f207f2a` — `fix: viewer UX round — state bridge, friendly status, embedded chrome, placeholder` (`src/viewer/app.mjs`, `client.mjs`, `viewer.html`)
- Widget fix commit: `f971cbc` — `fix: widget theming, config schema, and state-aware status bar` (`scripts/sync-viewer.sh`, `main.qml`, `config.qml`, `main.xml`, `configGeneral.qml`)
- Amended specs: `879893e` (`docs: ux review, rulings F-01..F-17, spec amendments…`), sync-script amendment from `e25a1c2`
- Working tree: `git diff --exit-code HEAD -- src tests scripts` → exit 0; `git status --short` → ` M docs/goal/TEAM_LOG.md` only (pre-existing, outside `src/`/`tests/`/`scripts/`).
- Generated `src/plasmoid/contents/ui/viewer.html` is gitignored (`.gitignore:7`) and was regenerated during this review.

Scope note: static and gate verification only — no browser, GUI, printer, servers, or package installs were used, per the round-3b constraints.

---

## Check 1 — Spec fidelity (amended specs) — PASS

Method: extracted fenced code blocks from the amended specs (`re.findall(r"```[^\n]*\n(.*?)```", ..., re.S)`), stripped trailing newlines only, compared with `difflib.unified_diff` against the working-tree files.

Result (all 8 blocks IDENTICAL, diff empty):

```
docs/spec/03-viewer.md: total blocks=7
  BLOCK 1 -> src/viewer/client.mjs: IDENTICAL (11249 chars)
  BLOCK 2 -> src/viewer/app.mjs: IDENTICAL (6661 chars)
  BLOCK 3 -> src/viewer/viewer.html: IDENTICAL (4259 chars)
docs/spec/05-bridge-settings.md: total blocks=9
  BLOCK 1 -> scripts/sync-viewer.sh: IDENTICAL (1756 chars)
  BLOCK 2 -> src/plasmoid/contents/ui/main.qml: IDENTICAL (5949 chars)
  BLOCK 3 -> src/plasmoid/contents/config/config.qml: IDENTICAL (171 chars)
  BLOCK 4 -> src/plasmoid/contents/config/main.xml: IDENTICAL (683 chars)
  BLOCK 5 -> src/plasmoid/contents/config/configGeneral.qml: IDENTICAL (1792 chars)
```

Working-tree files match `HEAD` (no uncommitted drift in tracked source):

```
$ git diff --exit-code HEAD -- src tests scripts; echo "DIFF_EXIT=$?"
DIFF_EXIT=0
```

---

## Check 2 — P0 closure (sync script) — PASS

### 2.1 Deterministic regeneration, exit 0

```
$ ./scripts/sync-viewer.sh; echo "EXIT1=$?"; sha256sum src/plasmoid/contents/ui/viewer.html
wrote src/plasmoid/contents/ui/viewer.html (28137 bytes, 4 modules inlined)
EXIT1=0
6a8068e961d70bde7c164513ac869be5acd97c610cf572ca16576d2105bfdc48  src/plasmoid/contents/ui/viewer.html
$ ./scripts/sync-viewer.sh; echo "EXIT2=$?"; sha256sum src/plasmoid/contents/ui/viewer.html
wrote src/plasmoid/contents/ui/viewer.html (28137 bytes, 4 modules inlined)
EXIT2=0
6a8068e961d70bde7c164513ac869be5acd97c610cf572ca16576d2105bfdc48  src/plasmoid/contents/ui/viewer.html
```

Identical sha256 across both runs; exit 0 both times.

### 2.2 Inline module parses (`/usr/bin/node --check`)

Extracted the `<script type="module">` body from the generated file with byte regex `rb'<script type="module">\n(.*?)\n</script>'` (23,921 bytes, 0 CR bytes) to scratch and checked it:

```
$ /usr/bin/node --check /home/sheppe/.hermes/profiles/application-tester/cache/scratch/viewer-inline-final.mjs
node --check exit: 0 stderr: ''
```

### 2.3 Generated-file assertions

```
size: 28175
raw CR bytes: 0
occurrences 'import ': 0
occurrences src="app.mjs": 0
occurrences sdp.split('\r\n'): 2      # backslashes preserved (0 occurrences of literal CR/LF form)
class K2CameraClient: 1
function encodeOffer: 1
export function encodeOffer: 0
export occurrences: 0
module script tags: 1
```

Relevant extracted-module lines (backslash escapes intact):

```
87  function encodeOffer(sdp, extra = {}) {
124     const lines = sdp.split('\\r\\n');
167   const result = sdp.split('\\r\\n').map(line => {
277 class K2CameraClient extends EventTarget {
```

### 2.4 Generated file is gitignored (P2)

```
$ git check-ignore src/plasmoid/contents/ui/viewer.html; echo "CHECKIGNORE_EXIT=$?"
src/plasmoid/contents/ui/viewer.html
CHECKIGNORE_EXIT=0
$ grep -n "viewer.html" .gitignore
7:src/plasmoid/contents/ui/viewer.html
```

---

## Check 3 — UX closure (F-01..F-16 from the brief, F-17 per ruling) — PASS

| Finding | Evidence (file:line) | Verdict |
|---|---|---|
| F-01 | `src/plasmoid/contents/config/config.qml:1` = `import org.kde.plasma.configuration` | PASS |
| F-02 | `src/plasmoid/contents/config/main.xml` exists; `ET.parse` succeeds; entries: `[('printerIp','String', empty), ('autoMode','Int','0'), ('autoReconnect','Bool','true'), ('videoFit','Int','0')]`; `<kcfgfile name=""/><group name="General">` | PASS |
| F-03 | `grep -c "PlasmaCore" src/plasmoid/contents/ui/main.qml` → `0`; `grep -c "Kirigami" src/plasmoid/contents/ui/main.qml` → `23` | PASS |
| F-04 | `src/viewer/app.mjs:109` `window.k2bridge?.viewerState(state, shownDetail);` inside the `state` listener (`:104-113`); also `:123` in the no-IP error path | PASS |
| F-05 | `src/viewer/app.mjs:177` `bridge.toggleRequested.connect(on => { if (on) start(); else stop(); });` | PASS |
| F-06 | `src/viewer/client.mjs:287` `if (this.state !== 'offline') {` inside `_scheduleReconnect` | PASS |
| F-07 | `src/viewer/app.mjs:176` `document.body.classList.add('embedded');`; `src/viewer/viewer.html:35-38` `body.embedded .controls, body.embedded #status, body.embedded #settingsPanel, body.embedded #debug { display: none !important; }` | PASS |
| F-08 | `main.qml:30` `function stateLabel(state)`, `:42` `function stateColor(state)`, `:56-59` `Layout.minimumWidth/Height/PreferredWidth/PreferredHeight: Kirigami.Units.gridUnit * 16/11/24/16`, `:100-120` scrim `Rectangle` with `color: Qt.rgba(Kirigami.Theme.backgroundColor.r/g/b, 0.8)` (`:107-109`), `:114` `text: i18n("Camera")`, `:115` `Accessible.name: i18n("Printer camera")`, `:116` `Accessible.description`, `:117` `focusPolicy: Qt.StrongFocus`; hardcoded color grep `#[0-9a-fA-F]{3,8}|rgba?\(` matches only `:107` (theme-token Qt.rgba) | PASS |
| F-09 | `app.mjs:68-76` `STATE_TEXT` (incl. `idle: 'off'`, `offline: 'printer offline'`), `:78-96` `friendlyDetail` with actionable rewrites at `:81` `printer not responding — check it is powered on and the IP is correct`, `:84` `printer rejected the token — try Connection mode = Token`, `:87` `firmware needs a token — try Connection mode = Token`, `:90` `no video — check the printer, then try Connection mode = Token`, `:93` `no H.264 decoder available in this viewer`; `setStatus` at `:98-102` uses `STATE_TEXT` and raw state in `data-state` | PASS |
| F-10 | `main.qml:44-50` state colors from `Kirigami.Theme.*TextColor`; `:128` `color: Kirigami.Theme.backgroundColor`; `:139` `color: root.stateColor(root.feedState)`; `:140` `font.pointSize: Kirigami.Theme.defaultFont.pointSize` + `:141` `Font.Bold`; `:147-149` `Kirigami.Theme.textColor`, `opacity: 0.8`, `Kirigami.Theme.smallFont.pointSize`; no hardcoded hex/rgba left in any QML file | PASS |
| F-11 | `main.qml:111-119`: labeled `PlasmaComponents3.Switch` (`text: i18n("Camera")`), `Accessible.name`, `Accessible.description`, `focusPolicy: Qt.StrongFocus`, on scrim `Rectangle` `:100-120` | PASS |
| F-12 | `main.qml:56-59` min/preferred Layout hints (`gridUnit * 16/11/24/16`); `viewer.html:14-16` `.controls` has `flex-wrap: wrap; justify-content: flex-end; max-width: calc(100% - 20px);`; `:19` `#settingsPanel` `width: min(260px, calc(100% - 20px))` | PASS |
| F-13 | `app.mjs:178-184`: `const oldHost = config.host; const oldMode = config.mode; applyConfig(next, { persist: false }); const active = ACTIVE_STATES.includes(client.state); if (active && (oldHost !== config.host || oldMode !== config.mode)) window.k2.connect();` | PASS |
| F-14 | `viewer.html:39-40` `#placeholder` CSS, `:46` `<div id="placeholder">Camera off</div>`; `app.mjs:111` `placeholder.hidden = state !== 'idle';` | PASS |
| F-15 | `configGeneral.qml:16-18` `validator: RegularExpressionValidator { regularExpression: /^[0-9A-Za-z.:\-\[\]]*$/ }`; helper `Label`s at `:20-26` and `:36-42`; fit labels `:52-53` `Contain (letterbox — shows the whole frame)` / `Cover (fills the widget — crops edges)`; `viewer.html:61-63` mode options and `:69-70` fit option texts match exactly; HTML helper paragraphs in `viewer.html` (`The printer's LAN address only…`, `Leave on Auto detect…`) | PASS |
| F-16 | `viewer.html:25-27` `#status` has `background: rgba(12, 14, 16, .82)`, `font-size: 13px`, `max-width: calc(100% - 20px)`; `:31-33` `button` has `background: rgba(12, 14, 16, .82)` and hover `:33`; `:34` `button:focus-visible, input:focus-visible, select:focus-visible { outline: 2px solid #58dfa0; outline-offset: 2px; }`; state color rules `:28-30` | PASS |
| F-17 | Per coordinator ruling (TEAM_LOG: keep Reconnect in standalone as a dev tool): button retained; silent no-help branch fixed at `app.mjs:136-145` — empty host now opens `settingsPanel` and calls `setStatus('error', 'Set the printer IP first')`; hidden in embedded mode by F-07 rule (`viewer.html:35`) | PASS |

Folded items from the ruling, verified in passing:

- F-18: `main.qml:38` `default: return i18n('Off')` — localized.
- F-19: `app.mjs:69` `idle: 'off'` with `data-state` holding the raw state (`app.mjs:101`).
- F-20: `grep -rn "PlasmaCore" docs/spec/` → none; spec 05 now uses Kirigami.
- F-21: noted only (ruling), not a defect.

---

## Check 4 — Gates — PASS

### 4.1 Unit tests

```
$ /usr/bin/node --version
v26.15.0
$ /usr/bin/node --test tests/
…
ℹ tests 15
ℹ suites 0
ℹ pass 15
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
TEST_EXIT=0
```

15 pass, 0 fail, 0 skipped, exit 0.

### 4.2 qmllint

```
$ qmllint src/plasmoid/contents/ui/main.qml src/plasmoid/contents/config/config.qml src/plasmoid/contents/config/configGeneral.qml
QMLINT_EXIT=0
```

(`qmllint 1.0`, no diagnostics emitted, exit 0.)

### 4.3 kpackagetool6 list

```
$ kpackagetool6 --type Plasma/Applet --list | grep -i k2camerawidget
com.github.k2camerawidget
GREP_EXIT=0
```

### 4.4 Installed package matches source

Installed tree (`~/.local/share/plasma/plasmoids/com.github.k2camerawidget/`):

```
contents/config/configGeneral.qml
contents/config/config.qml
contents/config/main.xml
contents/ui/main.qml
contents/ui/viewer.html
metadata.json
```

Diffs against working tree (all exit 0 / empty):

```
== DIFF main.qml ==        main=0
== DIFF config.qml ==      config=0
== DIFF configGeneral.qml == general=0
== DIFF main.xml ==        xml=0
== DIFF metadata.json ==   meta=0
== DIFF viewer.html vs freshly generated == viewer=0
```

Hashes of source-generated vs installed viewer:

```
6a8068e961d70bde7c164513ac869be5acd97c610cf572ca16576d2105bfdc48  src/plasmoid/contents/ui/viewer.html
6a8068e961d70bde7c164513ac869be5acd97c610cf572ca16576d2105bfdc48  /home/sheppe/.local/share/plasma/plasmoids/com.github.k2camerawidget/contents/ui/viewer.html
```

Installed viewer sanity: `size 28175 CR 0 import  0 appmjs 0 split 2 class 1 fn encodeOffer 1` — i.e. the installed package carries the fixed generated file (valid only after the engineer's upgrade, as noted).

Installed metadata parses with `KPackageStructure`/`KPlugin.Id`:

```
{'KPlugin': {'Name': 'K2 Camera Widget', …, 'Id': 'com.github.k2camerawidget', …},
 'KPackageStructure': 'Plasma/Applet', 'X-Plasma-API': 'declarativeappletscript', 'X-Plasma-MainScript': 'ui/main.qml'}
```

---

## Closure table — P0 / P2 / F-01..F-17

| ID | Item | Status | Evidence |
|---|---|---|---|
| P0-1 | `re.subn` string replacement unescaped backslashes → raw CRs, `node --check` failed | CLOSED | `sync-viewer.sh` uses callable `subn(lambda …)`; generated file 0 CR bytes; `sdp.split('\r\n')` ×2 with backslashes intact; extracted module `node --check` exit 0 |
| P0-2 | Verbatim concat left `import`/`export` → duplicate bindings / unresolved imports | CLOSED | 0 `import `, 0 `export `, 0 `src="app.mjs"`, 1 module script tag; `class K2CameraClient` and `function encodeOffer` present; `node --check` exit 0 |
| P2 | Generated `viewer.html` untracked | CLOSED | `git check-ignore` exit 0; `.gitignore:7`; `git status` clean of it |
| F-01 | config module import | CLOSED | `config.qml:1` |
| F-02 | KConfig schema + defaults | CLOSED | `main.xml` parse OK, 4 entries/defaults |
| F-03 | Removed PlasmaCore singletons | CLOSED | `PlasmaCore` count 0, `Kirigami` count 23 |
| F-04 | State forwarded to QML bridge | CLOSED | `app.mjs:109` |
| F-05 | QML toggle wired | CLOSED | `app.mjs:177` |
| F-06 | `offline` state preserved | CLOSED | `client.mjs:287` |
| F-07 | Embedded chrome hidden | CLOSED | `app.mjs:176`, `viewer.html:35-38` |
| F-08 | `main.qml` replacement (labels/colors/mins/scrim/a11y) | CLOSED | `main.qml:30,42,56-59,100-120` |
| F-09 | Friendly state copy + actionable errors | CLOSED | `app.mjs:68-102` |
| F-10 | Hardcoded QML colors / undersized text | CLOSED | `main.qml:44-50,128,139-149`; hex/rgba grep only theme-token `:107` |
| F-11 | Toggle discoverability / a11y | CLOSED | `main.qml:111-119` |
| F-12 | Minimum size + narrow HTML CSS | CLOSED | `main.qml:56-59`, `viewer.html:14-16,19` |
| F-13 | Mode change while active reconnects | CLOSED | `app.mjs:178-184` |
| F-14 | Idle placeholder | CLOSED | `viewer.html:39-40,46`, `app.mjs:111` |
| F-15 | Settings validation + helper copy | CLOSED | `configGeneral.qml:16-18,20-26,36-42,52-53`; `viewer.html:61-63,69-70` |
| F-16 | HTML status/button contrast + focus ring | CLOSED | `viewer.html:25-34` |
| F-17 | Reconnect button redundant / silent fail (P3) | CLOSED (per ruling: keep in standalone, fix silent branch) | `app.mjs:136-145`, hidden in embedded `viewer.html:35` |

---

## Final verdict — SHIP

All four checks PASS against working tree at `HEAD` `05af551dc6ee4e4ab2b3781454088092ab489498` with fixes pinned to `f207f2a` (viewer) and `f971cbc` (widget). Spec fidelity is exact for all 8 fenced blocks; both P0s and the P2 are closed; every F-01..F-17 (with F-18/F-19 folded, F-21 noted) is evidenced; unit tests (15/15), `qmllint` (exit 0), `kpackagetool6 --list`, and installed-package parity all pass.

### Defect list

None.

- P0: 0
- P1: 0
- P2: 0

### Residual notes (non-blocking)

1. Observation only, no defect: `scripts/sync-viewer.sh` prints its byte count in characters (`len(new_html)` = 28137) while the UTF-8 file is 28175 bytes on disk. Matches the spec block verbatim, so not a deviation; noting for transparency.
2. Live runtime behavior (real printer video, widget interaction in Plasma) was out of scope for this round-3b pass by constraint; this verdict covers static fidelity, generated-artifact validity, QML lint, unit tests, and installed-package parity.
