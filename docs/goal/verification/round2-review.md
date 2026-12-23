# Round 2 Independent Verification — phase-03 fix, phase 04, phase 05

- **Verifier:** application-tester
- **Date:** 2026-12-23 13:11 MST
- **Repo:** `/home/sheppe/projects/K2-Camera-Widget` (branch `main`)
- **Specs:** `docs/spec/03-viewer.md` (amended), `docs/spec/04-plasmoid-skeleton.md` (amended), `docs/spec/05-bridge-settings.md`
- **Scope:** static inspection + unit tests only (no browser, no GUI, no printer, no package installs, no servers)

## Commits verified

| Commit | Subject |
|---|---|
| `31e6451` | fix: pre-media failure cap semantics (terminal vs offline) and status line frame age |
| `3cda708` | feat: plasma widget skeleton (installable empty applet) |
| `129f012` | feat: widget video surface, QML toggle, and settings bridge |
| `bed1f305a048970c55d51ca8e472c7d0909598e5` | HEAD at verification time: `docs: team log — round 3 dispatched (tester + ux)` |

Working tree vs `bed1f30`: tracked files clean (`git diff --stat HEAD` empty); one untracked generated artifact `src/plasmoid/contents/ui/viewer.html` (produced by `scripts/sync-viewer.sh`).

Verification ran against the working tree at `bed1f30` (no commits landed during verification).

---

## Check 1 — Phase-03 fix (defect closure)

### 1.1 Spec fidelity (first two fenced blocks of `docs/spec/03-viewer.md` vs `src/viewer/client.mjs`, `src/viewer/app.mjs`)

**Result: PASS**

Method: Python 3 `re` extraction of fenced blocks from the spec + `difflib.unified_diff` against the files, ignoring a trailing newline only.

Quoted output:

```
=== CHECK 1: spec 03 blocks 1-2 vs client.mjs, app.mjs ===
spec03 total blocks: 7
BLOCK 1 -> src/viewer/client.mjs: IDENTICAL (excluding trailing newline), len=11205
BLOCK 2 -> src/viewer/app.mjs: IDENTICAL (excluding trailing newline), len=5170
```

SHA-256 of verified files:

```
efce4ed9ba660a9734f3b903bfef959ad9ff2cfc9cd3db399f9d52c424d1720e  src/viewer/client.mjs
3b98442f19043b4d9a79d8821960664c4811d27b7d86940a205cc9f2491c7c66  src/viewer/app.mjs
```

(Bonus: `src/viewer/viewer.html` is also byte-identical to spec 03 block 3. Not required by this check.)

### 1.2 DEF-01 closure (R5 pre-media cap semantics)

**Verdict: CLOSED** — all four required elements verified in `src/viewer/client.mjs`:

(a) `class K2TerminalError extends Error {}` exists — `src/viewer/client.mjs:24`:
```js
class K2TerminalError extends Error {}
```

(b) `_runConnect` catch routes `K2TerminalError` → `error` + `return` (no reconnect); everything else → `offline` + `_scheduleReconnect` — `src/viewer/client.mjs:146-156`:
```js
    } catch (error) {
      if (myAttempt !== this.attempt) return;
      this._teardown();
      if (error instanceof K2TerminalError) {
        this.setState('error', error.message);
        return; // terminal: user must act (change settings); no auto-retry
      }
      this.reconnects += 1;
      this.setState('offline', error.message);
      this._scheduleReconnect(myAttempt);
    }
```

(c) `_onConnectionState` uses an `everLive` branch (`reconnecting` vs `offline` before media) — `src/viewer/client.mjs:172-188`:
```js
  _onConnectionState(pc, myAttempt) {
    if (myAttempt !== this.attempt || pc !== this.pc) return;
    if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
      if (this.state === 'live' || this.state === 'connecting') {
        this.reconnects += 1;
        if (this.everLive) {
          this.setState('reconnecting', `connection ${pc.connectionState}`);
        } else {
          this.setState('offline', `connection ${pc.connectionState} before media`);
        }
        this._teardown();
        this._scheduleReconnect(myAttempt);
      }
    } else if (pc.connectionState === 'connected') {
      this.setState('connecting', 'ICE/DTLS connected; waiting for media');
    }
  }
```

(d) Signalling loop tracks `sawHttpResponse` and throws `K2TerminalError` only when an HTTP response was seen — `src/viewer/client.mjs:118-140`:
```js
      let answer = null;
      let lastError = null;
      let sawHttpResponse = false;
      for (const url of urls) {
        try {
          const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'plain/text' },
            body,
          });
          sawHttpResponse = true;
          const text = (await response.text()).trim();
          if (!response.ok) throw new Error(`HTTP ${response.status}: ${text.slice(0, 120)}`);
          answer = decodeAnswer(text);
          break;
        } catch (error) {
          lastError = error;
        }
      }
      if (!answer) {
        const message = `camera: signalling failed — ${lastError?.message ?? 'no response'}`;
        throw sawHttpResponse ? new K2TerminalError(message) : new Error(message);
      }
```
Transport failures (`fetch` rejects before any HTTP response) leave `sawHttpResponse === false` → plain `Error` → `offline` + capped-backoff reconnect. HTTP responses (including token error 400 / bad answer) → `K2TerminalError` → `error`, no retry.

### 1.3 DEF-02 closure (R8 frame age on status line)

**Verdict: CLOSED** — `src/viewer/app.mjs:114-120`:
```js
setInterval(() => {
  if (client.state === 'live') {
    const s = client.getStatus();
    const age = s.lastFrameAge >= 0 ? `${(s.lastFrameAge / 1000).toFixed(1)}s` : '—';
    setStatus('live', `${(s.bytesRate / 1024).toFixed(0)} KB/s · age ${age} · reconnects ${s.reconnects}`);
  }
}, 2000);
```
`getStatus().lastFrameAge` is computed at `src/viewer/client.mjs:58` (`lastFrameAt > 0 ? Math.round(performance.now() - this.lastFrameAt) : -1`), so the live status line now includes `age <n.n>s` (or an em dash before the first frame).

### 1.4 Tests and syntax checks

**Result: PASS**

Command + quoted output:
```
$ /usr/bin/node --version
v26.15.0
$ /usr/bin/node --test tests/
✔ encodeOffer produces base64 JSON with type offer ...
... (15 tests listed) ...
ℹ tests 15
ℹ suites 0
ℹ pass 15
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
EXIT=0
```
```
$ /usr/bin/node --check src/viewer/client.mjs && /usr/bin/node --check src/viewer/app.mjs
PASS node --check src/viewer/client.mjs
PASS node --check src/viewer/app.mjs
```
**15 pass, 0 fail, 0 skipped — exactly as expected.**

---

## Check 2 — Phase 04

### 2.1 Spec fidelity (`docs/spec/04-plasmoid-skeleton.md` blocks vs `src/plasmoid/metadata.json`, `src/plasmoid/contents/ui/main.qml`)

**Result: PASS**

`metadata.json` vs spec 04 block 1 — **IDENTICAL** (modulo trailing newline), `len=498`.

`src/plasmoid/contents/ui/main.qml` — currently the **phase-05** replacement (as required), so it differs from spec 04's placeholder block; verified against spec 05 block 2 — **IDENTICAL** (`len=3692`, see Check 3.1). The phase-04 commit's version was checked against spec 04 block 2 via `git show 3cda708:src/plasmoid/contents/ui/main.qml`:

```
spec04 block2 == 3cda708 main.qml: True
spec04 block1 == 3cda708 metadata.json: True
```

Quoted diff summary for current main.qml vs spec 04 block 2 (expected supersession):
```
=== CHECK 2: spec 04 blocks vs metadata.json, main.qml ===
BLOCK 1 -> src/plasmoid/metadata.json: IDENTICAL (excluding trailing newline), len=498
BLOCK 2 -> src/plasmoid/contents/ui/main.qml: DIFF (119 diff lines)
```
The diff is entirely the phase-05 upgrade (`import QtWebChannel`, `import QtWebEngine`, `WebEngineView`, `bridge`, toggle switch, status bar, `Connections`).

`metadata.json` parses as valid JSON (`node -e "JSON.parse(...)"` → `JSON OK`); it carries the amended `KPackageStructure: "Plasma/Applet"` (line 29).

### 2.2 `qmllint`

**Result: PASS** — exit 0, no output:
```
$ /usr/sbin/qmllint src/plasmoid/contents/ui/main.qml src/plasmoid/contents/config/config.qml src/plasmoid/contents/config/configGeneral.qml
QMLLINT_EXIT=0
```
Phase-04 historical `main.qml` (extracted from commit `3cda708` to scratch) also lints clean (`EXIT=0`).

### 2.3 Installation listing

**Result: PASS**:
```
$ /usr/sbin/kpackagetool6 --type Plasma/Applet --list | grep -i k2camera
com.github.k2camerawidget
GREP_EXIT=0
```
```
$ /usr/sbin/kpackagetool6 --type Plasma/Applet --show com.github.k2camerawidget
Showing info for package: com.github.k2camerawidget
  Name       : K2 Camera Widget
  Description: Live view of a Creality K2-series printer camera with an on/off toggle
  Plugin     : com.github.k2camerawidget
  Author     : K2 Camera Widget contributors
  Path       : /home/sheppe/.local/share/plasma/plasmoids/com.github.k2camerawidget/
SHOW_EXIT=0
```

---

## Check 3 — Phase 05

### 3.1 Spec fidelity (`docs/spec/05-bridge-settings.md` blocks 1–4 vs `scripts/sync-viewer.sh`, `main.qml`, `config.qml`, `configGeneral.qml`)

**Result: PASS**

Quoted output:
```
=== CHECK 3: spec 05 blocks vs sync-viewer.sh, main.qml, config.qml, configGeneral.qml ===
spec05 total blocks: 8
BLOCK 1 -> scripts/sync-viewer.sh: IDENTICAL (excluding trailing newline), len=1127
BLOCK 2 -> src/plasmoid/contents/ui/main.qml: IDENTICAL (excluding trailing newline), len=3692
BLOCK 3 -> src/plasmoid/contents/config/config.qml: IDENTICAL (excluding trailing newline), len=170
BLOCK 4 -> src/plasmoid/contents/config/configGeneral.qml: IDENTICAL (excluding trailing newline), len=1034
```
`main.qml` is the phase-05 version (WebEngineView + bridge + toggle + status bar), not the phase-04 placeholder. Confirmed.

### 3.2 `scripts/sync-viewer.sh` execution and generated file

**Result: PARTIAL — literal assertions PASS, but the generated artifact is invalid JavaScript (defects 1 and 2 below).**

- Executable:
```
-rwxr-xr-x 1 sheppe sheppe 1128 Dec 23 13:08 scripts/sync-viewer.sh
```
- Run 1 (exit 0):
```
wrote src/plasmoid/contents/ui/viewer.html (25840 bytes, 4 modules inlined)
RUN1_EXIT=0
1c720ab72e3a7ba1ef2e3f721c359ad4ab3edc2e0b7d3ee177e23733888b5195  src/plasmoid/contents/ui/viewer.html
```
- Run 2 (exit 0), deterministic:
```
wrote src/plasmoid/contents/ui/viewer.html (25840 bytes, 4 modules inlined)
RUN2_EXIT=0
1c720ab72e3a7ba1ef2e3f721c359ad4ab3edc2e0b7d3ee177e23733888b5195  src/plasmoid/contents/ui/viewer.html
```
Identical SHA-256 across runs.
- Literal content assertions:
```
class K2CameraClient             count=1
class K2TerminalError            count=1
sawHttpResponse                  count=3
age ${age}                       count=1
export function encodeOffer      count=1
src="app.mjs"                    count=0
```
All required literal assertions PASS (fixed client present, no `src="app.mjs"`).

- **Functional validity of generated file — FAIL (evidence for Defects 1 and 2):**
Extracting the inline `<script type="module">` block byte-exactly (22,702 bytes) and syntax-checking it:

```
extracted bytes: 22702 CR count: 4 backslash count: 0
$ /usr/bin/node --check inline_viewer_exact.mjs
.../inline_viewer_exact.mjs:47
    const lines = sdp.split('
                            ^
SyntaxError: Invalid or unexpected token
NODE_CHECK_EXIT=1
```

Root cause: `scripts/sync-viewer.sh:26` calls `pattern.subn(inline, html)` with `inline` as a **replacement string**, so Python's `re` unescapes backslash sequences in the concatenated JS source. Every `\r\n` (4 occurrences in `signalling.mjs`) became raw CR LF, and `\n` in `app.mjs:27` became a raw LF — the generated file contains **0 backslash bytes** and **4 CR bytes**. Minimal demonstration:
```
source repr: "const s = '\\r\\n';"
re.subn replacement repr: "const s = '\r\n';"
lambda replacement repr: "const s = '\\r\\n';"
```
Manifestations in `src/plasmoid/contents/ui/viewer.html`:
```
109:    const lines = sdp.split('<raw CR><raw LF>
154:  const result = sdp.split('<raw CR><raw LF>
580:  debugBox.textContent = log.join('<raw LF>
```

Even after restoring only those escapes, the inline module still fails to parse because the four ES modules are concatenated verbatim with their `import` declarations intact:

```
$ /usr/bin/node --check inline_viewer_escapes_restored.mjs
.../inline_viewer_escapes_restored.mjs:107
import { formatHost } from './signalling.mjs';
         ^^^^^^^^^^
SyntaxError: Identifier 'formatHost' has already been declared
SIM_CHECK_EXIT=1
```
and the inline script retains relative imports at generated `viewer.html:173`, `:254-255`, `:554`:
```
173: import { formatHost } from './signalling.mjs';
254: } from './signalling.mjs';
255: import { requestVideoToken } from './telemetry.mjs';
554: import { K2CameraClient } from './client.mjs';
```
None of these `.mjs` files exist next to the installed `viewer.html` (`find ~/.local/share/plasma/plasmoids/com.github.k2camerawidget/ -name '*.mjs' | wc -l` → `0`; `contents/ui/` contains only `main.qml` and `viewer.html`). The widget's inline module therefore fails to parse/load and the viewer JS never runs.

### 3.3 `qmllint` on all three QML files

**Result: PASS** — see 2.2: exit 0, no output for `main.qml`, `config.qml`, `configGeneral.qml`.

### 3.4 Installed plasmoid contents

**Result: PASS on presence — installed copy carries the same broken generated viewer (inherits defects 1 & 2).**

`kpackagetool6 --list | grep k2camerawidget` → `com.github.k2camerawidget` (3.x evidence). Installed package tree:
```
$ find ~/.local/share/plasma/plasmoids/com.github.k2camerawidget/ -type f | sort
.../contents/config/configGeneral.qml
.../contents/config/config.qml
.../contents/ui/main.qml
.../contents/ui/viewer.html
.../metadata.json
```
Hash comparison source vs installed (all match):
```
1c720ab7...  src/plasmoid/contents/ui/viewer.html
1c720ab7...  ~/.local/share/plasma/plasmoids/com.github.k2camerawidget/contents/ui/viewer.html
0050bfdb...  main.qml (both)
d41f8524...  config.qml (both)
57210ab9...  configGeneral.qml (both)
09d5094e...  metadata.json (both)
```
So the engineer's `--upgrade` did install `contents/ui/viewer.html`, and it is byte-identical to the freshly produced (currently broken) generated file.

---

## Defect closure verdicts (round-1 defects)

| Defect | Status | Evidence |
|---|---|---|
| **DEF-01** (P1, R5) pre-media cap semantics | **CLOSED** | `client.mjs:24` K2TerminalError; `:146-156` catch branches terminal→`error`+return / other→`offline`+reschedule; `:172-188` `everLive` branch; `:118-140` `sawHttpResponse` gating |
| **DEF-02** (P2, R8) last-frame age not rendered | **CLOSED** | `app.mjs:117-118` computes `age` from `getStatus().lastFrameAge` and renders `age ${age}` in the live status line |

---

## Defects

1. **P0 — `scripts/sync-viewer.sh:26`** (spec: `docs/spec/05-bridge-settings.md` block 1; manifests in `src/plasmoid/contents/ui/viewer.html:109,154,580`)
   `pattern.subn(inline, html)` passes the concatenated JS as an `re` replacement template, so Python unescapes every backslash sequence in the JS source. The generated file has 0 backslash bytes and 4 raw CR bytes; `'\r\n'` in `signalling.mjs` (lines 47, 71, 90, 98) became literal CR LF and `'\n'` in `app.mjs:27` became literal LF, producing invalid single-quoted string literals. `node --check` on the byte-exact inline module fails: `SyntaxError: Invalid or unexpected token` at `const lines = sdp.split('` + newline. **Impact:** the packaged widget's viewer script fails to parse; phase-05 DoD ("Widget shows live video when toggled ON") cannot be met. **Fix:** use a callable replacement (`pattern.subn(lambda _m: inline, html)`) or escape backslashes in the replacement; spec amendment required (engineer transcription is byte-equal to spec).

2. **P0 — `scripts/sync-viewer.sh:21-23`** (spec: `docs/spec/05-bridge-settings.md` block 1; manifests in `src/plasmoid/contents/ui/viewer.html:173,254-255,554`)
   The inliner concatenates the four ES modules verbatim, leaving static `import` declarations in the single inline module. (a) The imported bindings collide with the earlier declarations in the same module scope — after restoring only the escapes from Defect 1, `node --check` fails with `SyntaxError: Identifier 'formatHost' has already been declared` at inline line 107 (`import { formatHost } from './signalling.mjs';`). (b) The imports resolve `./signalling.mjs`, `./telemetry.mjs`, `./client.mjs` relative to the installed `contents/ui/viewer.html`; those files are not packaged (`find ... -name '*.mjs'` → 0; only `main.qml` and `viewer.html` exist in `contents/ui/`), so module resolution fails at load time even if the duplicate-binding syntax were resolved. **Impact:** independent ship-blocker for the embedded widget viewer. **Fix:** strip `import` lines and `export` keywords while concatenating (or use a real bundler); spec amendment required.

3. **P2 — `src/plasmoid/contents/ui/viewer.html` untracked** (`git status --short` → `?? src/plasmoid/contents/ui/viewer.html`; commit `129f012` contains only 4 files; `.gitignore` does not cover it)
   The generated packaged page is neither committed nor ignored. A fresh checkout followed by `kpackagetool6 --install src/plasmoid` would package a widget without `contents/ui/viewer.html` until `scripts/sync-viewer.sh` is run manually. The installed copy on this machine exists only because the engineer ran sync + upgrade outside git. Recommend either documenting the sync step as a mandatory packaging step (or adding it to the install path) or committing/ignoring the generated artifact explicitly.

---

## Final verdict

**NO-SHIP**

Phase 03 is fully verified: spec fidelity PASS, DEF-01 and DEF-02 confirmed CLOSED in the actual code, 15/15 unit tests pass, both fixed files pass `node --check`. Phase 04 is fully verified: spec fidelity (metadata.json; phase-04 main.qml at commit `3cda708`), `qmllint` exit 0, `kpackagetool6 --list` shows `com.github.k2camerawidget`, installed package present.

Phase 05 fails on the packaged viewer artifact: the engineer's files are byte-equal to spec 05 and lint/install cleanly, but the spec's `sync-viewer.sh` produces a syntactically invalid inline module (Defect 1, P0: `re.subn` replacement-escape corruption) that additionally retains unresolvable/colliding ES module imports (Defect 2, P0). Both defects originate in `docs/spec/05-bridge-settings.md` block 1, exactly as in round 1 — the engineer cannot fix them without deviating from the authoritative spec. Resolution: coordinator amends the spec 05 sync-viewer.sh block (lambda replacement + import/export stripping or bundler), engineer re-runs sync and re-verifies, then re-verify Check 3.

Verified commit pin: working tree at `bed1f305a048970c55d51ca8e472c7d0909598e5`; engineer commits `31e6451`, `3cda708`, `129f012`; generated `viewer.html` SHA-256 `1c720ab72e3a7ba1ef2e3f721c359ad4ab3edc2e0b7d3ee177e23733888b5195`.
