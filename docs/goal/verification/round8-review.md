# Round 8 review — Set IP… always available + terminal-error reset on host/mode change

Reviewer: application-tester
Date: 2026-12-24
Repo: `/home/sheppe/projects/K2-Camera-Widget` (branch `main`)

VERDICT: SHIP

Pinned state at review time:

- `HEAD` = `0f81fbcc5f9a677466552486f84defa58aef264c` (`docs: round-8 splices (always-visible Set IP + error reset) and follow-up brief`)
- Commits under test:
  - `fbd95c0b6510bfcbbe975ac78e85f5f38dd04a2c` — `fix: Set IP… always available; clear terminal error on host change`
  - `81ff357e4657d0345ddda08cb2b1234b00bd6b53` — `fix: clear terminal error on mode change too`
  - `0f81fbcc5f9a677466552486f84defa58aef264c` — `docs: round-8 splices …` (spec 03 block #1, spec 05 block #1, `TEAM_LOG.md`, `round8b-followup.md` only)
- Working tree: `git status --short` → empty (clean).
- Generated `src/plasmoid/contents/ui/viewer.html` (gitignored) sha256 `b6eb88cf550d827a0d499a658f303c3f9b5b6a04b6fd3e91c25811349eebeb52`, identical before and after `./scripts/sync-viewer.sh`, identical to the copy inside the `.plasmoid` archive, identical to the installed copy at `~/.local/share/plasma/plasmoids/com.github.k2camerawidget/contents/ui/viewer.html`.
- Installed `main.qml` sha256 `4f24eb0092ac62827277840ed4602f8bc60d414706d3d7d8c6504d8490778bf6` — matches source.

Scope note: independent code review + static QML verification + an original Node harness driving the real
`src/viewer/app.mjs` / `src/viewer/client.mjs` logic with stubbed DOM/timers/fetch/WebSocket/RTCPeerConnection.
No real Plasma rendering, no plasmashell interaction, no live printer traffic.

---

## Findings

No defects found. All round-8 acceptance criteria pass; gates reproduce.

Non-blocking observations (outside this round's owned files / not acceptance criteria):

- **R8-OBS-01 (info)** — `README.md:19-20` and `README.md:47-48` still describe the `Set IP…` button as
  first-run-only ("Until a printer IP is stored … a **Set IP…** button"). The button is now always visible.
  README is not part of the round-8 change scope (`src/plasmoid` + `src/viewer` + specs); the coordinator
  already queued a README copy sync in `TEAM_LOG.md`.
- **R8-OBS-02 (info, pre-existing cosmetic)** — `sync-viewer.sh` prints `(30985 bytes, 4 modules inlined)`
  while the written file is 31029 bytes: `len(new_html)` counts characters and the file contains non-ASCII
  glyphs (`…`, `—`). Deterministic output, hash stable; not introduced by round 8 and not a gate failure.

---

## Check 1 — Diff review (`fbd95c0`, `81ff357`, `0f81fbc`) — PASS

`git show --stat fbd95c0 81ff357 0f81fbc`:

```
fbd95c0  src/plasmoid/contents/ui/main.qml | 7 ++-----
         src/viewer/app.mjs                | 4 +++-
81ff357  src/viewer/app.mjs                | 8 +++++---
0f81fbc  docs/goal/TEAM_LOG.md                |  1 +
         docs/goal/briefs/round8b-followup.md | 26 ++++++++++++++++++++++++++
         docs/spec/03-viewer.md               |  6 +++++-
         docs/spec/05-bridge-settings.md      |  7 ++-----
```

Re-derived hunks (not trusting engineer summary):

1. `main.qml` (`fbd95c0`) — exactly 3 hunks:
   - `cancelSetup()`: `if (setupButton.visible) setupButton.forceActiveFocus()` → unconditional
     `setupButton.forceActiveFocus()` (`src/plasmoid/contents/ui/main.qml:97-100`).
   - status-bar `Row`: `width: parent.width - (setupButton.visible ? setupButton.width + smallSpacing*3 : smallSpacing*2)`
     → unconditional `width: parent.width - (setupButton.width + Kirigami.Units.smallSpacing * 3)`
     (`main.qml:204-208`).
   - `setupButton`: removed `visible: !String(plasmoid.configuration.printerIp || "").trim()`
     (`main.qml:228-238`). No replacement `visible` binding.
2. `app.mjs` (`fbd95c0` + `81ff357`) — one logical change in `window.k2.setConfig` only:
   `if (!oldHost && config.host && client.state === 'error') client.setState('idle');`
   → `if ((oldHost !== config.host || oldMode !== config.mode) && client.state === 'error') client.setState('idle');`
   placed before `const active = ACTIVE_STATES.includes(client.state);` (`src/viewer/app.mjs:174-193`).
3. `0f81fbc` — docs only: spec 03 block #1 and spec 05 block #1 spliced to the new sources; no prose/rule
   edits in specs; `TEAM_LOG.md` entry and the round-8b follow-up brief added.

No other source lines changed. `grep -rn "setupButton.visible" src docs/spec` → 0 matches;
`grep -rn "!String(plasmoid.configuration.printerIp" src` → only `main.qml:160` (the intended first-run
status-bar hint in the 1 s poll, not button visibility).

---

## Check 2 — Criterion 1: Set IP… always visible/usable — PASS (static + qmllint)

From `src/plasmoid/contents/ui/main.qml`:

- `setupButton` (`main.qml:228-238`): `ToolButton` inside always-visible `statusBar` (`visible: true`,
  `main.qml:195-203`); no `visible` property or binding; `text: i18n("Set IP…")`; `onClicked: widgetView.openSetup()`.
- Status-bar `Row` (`main.qml:204-208`) unconditionally subtracts the button width + margins, so the status
  labels never overlap the button regardless of `printerIp` state.
- `cancelSetup()` (`main.qml:97-100`) unconditionally returns keyboard focus to `setupButton`.
- Remaining `printerIp` dependency in `main.qml` is only the idle hint text (`main.qml:159-162`) — intended.

`qmllint` on the file exits 0 (see Check 7).

---

## Check 3 — Criterion 2: Overlay prefill / save / empty / cancel / Escape — PASS (static trace)

`src/plasmoid/contents/ui/main.qml`:

- `openSetup()` (`main.qml:84-89`): `setupField.text = String(plasmoid.configuration.printerIp || "")`,
  clears `setupError.visible`, opens overlay, focuses field → prefill of the stored IP on every open.
- `saveSetup()` (`main.qml:102-114`): trims; empty → `setupError.visible = true` + refocus and `return`
  before any config assignment (config and KConfig untouched); non-empty → writes
  `plasmoid.configuration.printerIp = value`, calls `plasmoid.configuration.writeConfig()` if available,
  then `hideSetup()`.
- Persist → push: `writeConfig()` persists; `Connections { target: plasmoid.configuration;
  function onPrinterIpChanged() { widgetView.pushConfig() } }` (`main.qml:354-360`) calls `pushConfig()`
  (`main.qml:70-73`), which `runJavaScript`s `window.k2.setConfig(JSON.stringify(currentConfig()))`.
- `hideSetup()` (`main.qml:91-95`): closes, clears error flag and field text; never touches config.
- `cancelSetup()` (`main.qml:97-100`) → `hideSetup()` only; `Keys.onEscapePressed` on the
  `fullRepresentation` root (`main.qml:77-82`) ignores Escape when not open, otherwise accepts it and calls
  `cancelSetup()`. Cancel/Escape leave stored config unchanged.
- Validator on `setupField` (`main.qml:303-305`): `RegularExpressionValidator /^[0-9A-Za-z.:\-\[\]]*$/`
  intact; `onAccepted` saves (Enter), `onTextEdited` hides the error.

---

## Check 4 — Criterion 3: `window.k2.setConfig` state branch table — PASS (harness)

Source under test (`src/viewer/app.mjs:174-193`):

```js
setConfig: next => {
  const oldHost = config.host;
  const oldMode = config.mode;
  applyConfig(next, { persist: false });
  // Any host or mode change clears a terminal error so the widget returns
  // to idle (Off) and can be switched on again against the new address.
  if ((oldHost !== config.host || oldMode !== config.mode) && client.state === 'error') {
    client.setState('idle');
  }
  const active = ACTIVE_STATES.includes(client.state);
  if (active && (oldHost !== config.host || oldMode !== config.mode)) {
    if (!config.host) {
      client.disconnect();
    } else {
      client.host = config.host;
      client.mode = config.mode;
      client.connect();
    }
  }
},
```

Trace against the acceptance table:

| Pre-state | `setConfig` change | Expected | Code path |
|---|---|---|---|
| `idle` | host and/or mode | store only, no connect | reset condition false (`state !== error`); `active` false → returns |
| ACTIVE (`connecting/live/stalled/reconnecting/offline`) | host or mode changed, new host non-empty | reconnect to new host/mode | `active` true → sets `client.host`/`client.mode` → `client.connect()` |
| ACTIVE | same host and mode | no-op | `(oldHost !== … \|\| oldMode !== …)` false → nothing |
| ACTIVE | host cleared | `disconnect()` → `idle` | `!config.host` → `client.disconnect()` (sets idle, clears detail) |
| `error` | host OR mode changed | `setState('idle')`, detail `''`, no reconnect in this call | reset fires; `active` computed **after** reset → `false` → no connect |
| `error` | unchanged host+mode | stays `error`, detail kept | both reset and active conditions false |
| `error` | only `autoReconnect`/`videoFit`/invalid fields | stays `error` | host/mode unchanged → reset condition false |

Independent harness `~/.hermes/cache/scratch/round8-tester.mjs` (written for this review, removed after):
fresh import of the real `src/viewer/app.mjs` per scenario (cache-busted `?case=N`), real
`src/viewer/client.mjs` state machine, stubbed `document`/`localStorage`/`location`/`window`,
record-only `setTimeout`/`setInterval`, controllable `fetch` (`hang` / `http500` / `ok` / reject),
`WebSocket` token stub, `RTCPeerConnection` stub (H.264 codec caps, offer/answer, track event).
Client instance captured by wrapping `K2CameraClient.prototype.connect/disconnect/setState`.

Scenarios and assertions (all PASS):

- **S1 idle**: stores host/mode/autoReconnect/videoFit in config; state stays `idle`, detail `''`, no PC
  created, client instance untouched (`host:''`, `attempt:null`); no `localStorage` write (persist:false);
  clearing host while idle also stores only.
- **S2 active/connecting (real `setSwitch(true)` → `connect()`)**: connects to `10.0.0.1` legacy
  (`http://10.0.0.1:8000/call/webrtc_local`), toggle checked, placeholder hidden; host change →
  reconnect to `10.0.0.2` (2nd PC, new fetch URL); same-value resend → no new attempt; mode-only change
  `legacy→token` → attempt increments, token WS channel opened for `10.0.0.2`; host cleared → `idle`,
  detail empty, no new PC, toggle unchecked, placeholder visible.
- **S3 active states `live`, `stalled`, `reconnecting`, `offline`** (state set on the real client
  instance): same-value resend keeps state & attempt; host change reconnects to `10.0.0.2`; host cleared →
  `disconnect` → `idle` with empty detail and no reconnect.
- **S4 terminal error (reached through the real HTTP 500 → `K2TerminalError` path)**:
  `error: signalling failed — HTTP 500: boom`, toggle unchecked, no timers scheduled. Host change →
  `state:'idle'`, raw `client.detail === ''`, `getStatus().detail === ''`, pcCount unchanged (no reconnect
  in that call), status text `off`, config host updated while `client.host` still old until switch ON.
  Then `setSwitch(true)` → `connecting` with `host:'10.0.0.2'`, 2nd PC, fetch URL `10.0.0.2` (full
  wrong-IP → error → fix → Off → ON sequence).
- **S5 error + mode-only change**: reset to `idle`, detail cleared, no reconnect; switch ON connects with
  `mode:'token'` and opens `ws://10.0.0.1:9999`.
- **S6 error + unchanged settings**: resends `{host}` same, `{mode}` same, padded same host
  (`" 10.0.0.1 "` trims equal), `{}`, invalid mode, non-string host → stays `error`, detail preserved,
  attempt unchanged (6/6).
- **S7 error + host cleared**: `idle`, detail cleared, no reconnect; new host stored while idle; switch ON
  connects to the new host (`10.0.0.9`, 2nd attempt).
- **S8 error + partial fields only**: `{autoReconnect:false}`, `{videoFit:'cover'}`, both → stays `error`,
  detail preserved, no reconnect.
- **S9 rapid save twice**: from error, two host saves back-to-back → stays `idle`, last host stored, no
  reconnect; switch ON connects to the last host. While connecting, two host saves → attempt advances to
  3, superseded attempt never builds a PC (cancellation works), final host `10.0.0.3` fetch URL.
- **S10 error-clearing edit + immediate `setSwitch(true)` (no awaited gap)**: `connecting` to `10.0.0.7`.
- **S11 real `live` path**: legacy + `ok` answer → `connecting (negotiated; waiting for video)` → track
  event → `live`, toggle checked; host change reconnects to `10.0.0.2`.
- **S12 first-run no IP**: standalone `setSwitch(true)` → `error`, raw detail
  `"Set the printer IP in Settings"`; setting IP → `idle`, detail cleared; then ON connects to `10.0.0.4`
  (auto mode WS). Embedded body variant → raw detail `"Set printer IP: click Set IP…"`.
- **S13 idle sequential mode edits** (`legacy → token → auto`) stored with no connect.

Result:

```
RESULT  pass=69 fail=0
exit=0
```

Note on rapid saves while connecting: pcCount is 2 rather than 3 because the superseded `_runConnect`
attempts abort at their `myAttempt !== this.attempt` guard before constructing a PC — correct cancellation,
verified via `attempt === 3`, `pcCount === 2`.

---

## Check 5 — Criterion 4: regressions — PASS

- **First-run hint**: `main.qml:159-162` unchanged (`unconfigured = feedState === "idle" &&
  !String(printerIp||"").trim()` → `statusDetail.text = s.detail || (unconfigured ? "Set printer IP to start" : "")`).
  Viewer side returns `state:'idle'` with `detail:''` for no IP (harness S1/S12); error-to-idle reset
  clears detail so the hint re-appears only when idle + no IP. Embedded error wording path covered in S12.
- **Round-6b scoping**: `pushConfig()` defined at `widgetView` scope (`main.qml:70-73`), `Connections`
  declared inside `fullRepresentation` (`main.qml:354-360`) calling `widgetView.pushConfig()`; no
  root-level reference to `webView`. Verified by reading the block; spec 05 block #1 byte-equal to source.
- **Switch checked-state derivation**: viewer `client` state listener sets
  `toggle.checked = ACTIVE_STATES.includes(state)` (`app.mjs:120`, list at `app.mjs:22`); QML poll sets
  `toggleSwitch.checked` for the same 5 active states (`main.qml:163-165`); `error`/`idle` → unchecked
  (harness S4/S7 assert toggle false; S2/S3 assert true while active).
- **Validator**: overlay `RegularExpressionValidator` (`main.qml:303-305`) and KCM validator
  (`configGeneral.qml:16-19`) unchanged; the same regex as spec 05.
- **`writeConfig`**: `if (typeof plasmoid.configuration.writeConfig === "function")
  plasmoid.configuration.writeConfig()` (`main.qml:110-112`) unchanged.
- **Config keys unchanged**: `main.xml` entries `printerIp` (String), `autoMode` (Int, 0), `autoReconnect`
  (Bool, true), `videoFit` (Int, 0) — identical to spec 05 block #3 (byte-equal, Check 6);
  `configGeneral.qml` aliases `cfg_printerIp/cfg_autoMode/cfg_autoReconnect/cfg_videoFit` intact.
- `app.mjs` `ACTIVE_STATES`, `applyConfig` field validation, `friendlyDetail`, `STATE_TEXT` untouched by
  the round-8 diff. `node --test tests/` 19/19 (Check 7).

---

## Check 6 — Criterion 5: spec fidelity — PASS (byte-equal)

Method: extract all fenced blocks with `re.findall(r"```(\w*)\n(.*?)```", text, re.S)` and compare bytes to
working-tree files.

```
docs/spec/03-viewer.md: 7 blocks
  block 0 js    len 12090  exact src/viewer/client.mjs        True  sha ab6e6f9dabcd
  block 1 js    len 6851   exact src/viewer/app.mjs           True  sha d94b24cdfbd2
  block 2 html  len 4319   exact src/viewer/viewer.html       True  sha 17d371868a26
docs/spec/05-bridge-settings.md: 9 blocks
  block 0 bash  len 1862   exact scripts/sync-viewer.sh       True  sha 37729328190d
  block 1 qml   len 14454  exact src/plasmoid/contents/ui/main.qml True sha 4f24eb0092ac
  block 2 qml   len 417    exact src/plasmoid/contents/config/config.qml True sha d4c7d6bff376
  block 3 xml   len 803    exact src/plasmoid/contents/config/main.xml   True sha a9d56629e854
  block 4 qml   len 2213   exact src/plasmoid/contents/config/configGeneral.qml True sha fcc4569f6d2b
```

Block #1 of each spec is byte-identical to its source (`app.mjs` 6851 B, `main.qml` 14454 B). Remaining
blocks (03: client.mjs, viewer.html; 05: sync script, config.qml, main.xml, configGeneral.qml) show no
drift. Spec 03 bash blocks and spec 05 bash blocks are command snippets; `0f81fbc`'s spec diff touched only
the two block #1 regions (verified via `git show 0f81fbc`).

---

## Check 7 — Criterion 6: gates reproduce — PASS

1. **Unit tests**

```
$ /usr/bin/node --test tests/
ℹ tests 19
ℹ suites 0
ℹ pass 19
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
exit=0
```

(`/usr/bin/node --version` → v26.15.0.)

2. **QML lint**

```
$ qmllint src/plasmoid/contents/ui/main.qml src/plasmoid/contents/config/config.qml src/plasmoid/contents/config/configGeneral.qml
qmllint combined exit=0
```

3. **Generated viewer**

```
$ sha256sum src/plasmoid/contents/ui/viewer.html   # before sync
b6eb88cf550d827a0d499a658f303c3f9b5b6a04b6fd3e91c25811349eebeb52
$ ./scripts/sync-viewer.sh
wrote src/plasmoid/contents/ui/viewer.html (30985 bytes, 4 modules inlined)
exit=0
$ sha256sum src/plasmoid/contents/ui/viewer.html   # after sync (unchanged, deterministic)
b6eb88cf550d827a0d499a658f303c3f9b5b6a04b6fd3e91c25811349eebeb52
$ wc -c src/plasmoid/contents/ui/viewer.html
31029 src/plasmoid/contents/ui/viewer.html
```

Inline `<script type="module">` extraction → scratch `/…/r8-inline.mjs`: 26722 bytes, 0 `import` lines,
0 `export` lines, 0 raw CR bytes, contains `oldMode !== config.mode` condition 2× (error reset + active
reconnect), old `!oldHost && config.host` pattern 0×;
`/usr/bin/node --check` exit 0. `grep -c "oldMode !== config.mode"` → `src/viewer/app.mjs:2`,
`src/plasmoid/contents/ui/viewer.html:2`. (The 30985 vs 31029 difference is chars vs bytes, R8-OBS-02.)

4. **Package zip**

```
$ zipinfo -1 com.github.k2camerawidget.plasmoid | wc -l
11
metadata.json
contents/
contents/ui/
contents/ui/viewer.html
contents/ui/main.qml
contents/assets/
contents/config/
contents/config/main.xml
contents/config/configGeneral.qml
contents/config/config.qml
LICENSE
```

Extracted archive members compared by sha256 to the working tree: all 7 files match, including
`viewer.html` (new condition present), `main.qml` (14454 B, new version) and `LICENSE` at archive root
(17337 B). Installed copy under `~/.local/share/plasma/plasmoids/com.github.k2camerawidget/` also matches
`main.qml` and `viewer.html` hashes.

---

## Left unexercised (and why)

- **Real Plasma rendering / interaction**: no offscreen `qml6` instantiation of `main.qml` was attempted
  because `PlasmoidItem` needs a Plasma shell/plasmoid context; per standing rules no windows on the
  owner's desktop and no plasmashell restart. Button visibility/focus and overlay prefill/Save/Cancel/Escape
  were verified by code inspection + `qmllint` (exit 0), not by clicking the live widget.
- **Plasma applet Configure dialog / KCM page**: not launched (owner's session dialog is broken shell-side;
  no shell interaction permitted). Files compared byte-for-byte to spec 05 blocks.
- **Real printer / live WebRTC**: no network traffic to the printer and no real browser/WebEngine session;
  state transitions were driven through the real `client.mjs` logic with stubbed transport (fetch/WS/PC).
  The full wrong-IP → terminal error → IP fix → idle → switch ON → connect-to-new-host sequence was
  reproduced in that harness, not against hardware.

Scratch files (`~/.hermes/cache/scratch/round8-tester.mjs`, `r8-inline.mjs`, `r8-zip/`) were removed after
collecting the outputs above.

---

STATUS: DONE
SUMMARY: Round 8 (always-visible Set IP… + terminal-error reset on host OR mode change) independently
reviewed and verified. Diff is exactly the intended three hunks in `main.qml` plus the `setConfig` reset
condition in `app.mjs`; specs 03/05 block #1 spliced byte-equal with no other block drift; all gates
reproduce (19/19 tests, qmllint exit 0, sync deterministic + inline `node --check` exit 0, zip 11 entries
with LICENSE at root matching sources, installed copy matching source). My own 69-assertion harness over
the real `app.mjs`/`client.mjs` logic passed 69/0, covering the full state-branch table and all requested
edge cases (error + host cleared, error + same settings, error + mode-only, partial fields, rapid saves,
immediate switch ON after fix, detail clearing, active states live/stalled/reconnecting/offline, real
connecting/live paths, first-run standalone/embedded wording). No defects; two non-blocking observations
(README first-run wording queued for sync; sync script prints char count vs byte count).

FILES:
- Added (committed): `docs/goal/verification/round8-review.md` (this report).
- No source, spec, test, config, or script files modified.

EVIDENCE:
- `git show fbd95c0 81ff357 0f81fbc` — diff limited to `main.qml` (3 hunks), `app.mjs` (`setConfig`) and
  docs/spec splices.
- `src/plasmoid/contents/ui/main.qml:97-100, 204-208, 228-238` — unconditional focus, Row width, no
  visibility binding; `:84-114` overlay prefill/save/cancel; `:159-162` first-run hint; `:354-360`
  round-6b scoping.
- `src/viewer/app.mjs:22, 174-193` — `ACTIVE_STATES` and reset-before-active condition.
- Scratch harness (removed): `pass=69 fail=0` covering S1–S13 (idle, active×5 states, error reset on host
  & mode, unchanged resends, host cleared, partial fields, rapid saves, immediate ON, real live, first-run
  standalone/embedded, idle mode edits).
- `/usr/bin/node --test tests/` → 19/19, exit 0; `qmllint` 3 files → exit 0.
- `./scripts/sync-viewer.sh` → sha unchanged `b6eb88cf…`; inline module 26722 B, `node --check` exit 0,
  new condition present 2×; `zipinfo -1` 11 entries incl. `LICENSE`; all 7 archive members sha-match tree.
- Spec block extraction: 03 block 1 == `app.mjs` (6851 B), 05 block 1 == `main.qml` (14454 B), all other
  file blocks exact.

VERDICT: SHIP

QUESTIONS:
- None blocking. Confirm whether README copy sync (R8-OBS-01) should be dispatched next as already queued
  in `TEAM_LOG.md`, and whether the owner wants the live desktop re-test (add widget → Set IP… with an
  existing/wrong IP → Save → error clears to Off → Camera ON) before cutting v0.1.0.

NEXT:
- Commit `docs/goal/verification/round8-review.md` (done in the same step as this report); proceed to
  README sync follow-up and owner live verification.
