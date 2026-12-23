# Phase 03 Independent Verification — Standalone viewer with anti-freeze client

- **Verifier:** application-tester
- **Date:** 2026-12-23 ~12:58 MST
- **Repo:** `/home/sheppe/projects/K2-Camera-Widget` (branch `main`)
- **Artifacts verified:** `src/viewer/client.mjs`, `src/viewer/app.mjs`, `src/viewer/viewer.html`
- **Commit verified:** `f55da9c` (`feat: standalone viewer with anti-freeze watchdog client`) — working tree matches commit (`git diff --stat f55da9c -- <3 files>` empty)
- **Spec:** `docs/spec/03-viewer.md`
- **Requirement source:** `docs/PLAN.md` § "Feed reliability requirements (the anti-freeze contract)" (R1–R8)
- **Verification scope:** static inspection + unit tests only (no browser, no printer, no network, no package install, no server)

> Timing note: on the very first directory listing the three files were not yet on disk (engineer still writing); they materialized at 12:56:52 and commit `f55da9c` was created before any check ran. All results below were produced against the real files in commit `f55da9c`.

---

## Check 1 — Spec fidelity

**Result: PASS**

Method: Python 3 script extracted every fenced code block from `docs/spec/03-viewer.md` in file order and compared blocks 1–3 (langs `js`, `js`, `html`) to the three files on disk using `difflib.unified_diff`, ignoring only a trailing newline. Script: `/home/sheppe/.hermes/profiles/application-tester/cache/scratch/check1_spec_diff.py`.

Command:

```
cd /home/sheppe/projects/K2-Camera-Widget && python3 /home/sheppe/.hermes/profiles/application-tester/cache/scratch/check1_spec_diff.py
```

Quoted output (exit 0):

```
total fenced blocks in spec: 7
block 1: lang='js' chars=10369
block 2: lang='js' chars=5072
block 3: lang='html' chars=3170
block 4: lang='bash' chars=73
block 5: lang='bash' chars=125
block 6: lang='bash' chars=71
block 7: lang='bash' chars=95

=== src/viewer/client.mjs vs block 1 (lang=js) ===
IDENTICAL (modulo trailing newline)

=== src/viewer/app.mjs vs block 2 (lang=js) ===
IDENTICAL (modulo trailing newline)

=== src/viewer/viewer.html vs block 3 (lang=html) ===
IDENTICAL (modulo trailing newline)

RESULT: PASS
```

SHA-256 of verified files (for reproducibility):

```
5aed1c4f3e9915b3583d1961e510b761caac3ee01bc9005bd099fdd32a0852c7  src/viewer/client.mjs
98280a83297a1f2c3319ec72f4a91cecf364735861d5d06a85b420c8b3c1e9af  src/viewer/app.mjs
823ef0b23a8f135bf52ef9b803971317e36c4a40b1aad5746a20ef3c0b7f04da  src/viewer/viewer.html
```

No differences other than the permitted trailing newline.

---

## Check 2 — Unit tests (`node --test tests/`)

**Result: PASS (when run with a Node ≥ 20, the version required by the spec)**
**Environment caveat:** the PATH `node` is v18.20.8, which skips 1 of the 15 tests (see below).

### 2a. Literal brief command with PATH node

Command:

```
cd /home/sheppe/projects/K2-Camera-Widget && node --test tests/
```

Quoted summary output (exit 0):

```
1..15
# tests 15
# suites 0
# pass 14
# fail 0
# cancelled 0
# skipped 1
# todo 0
```

Skipped test: `requestVideoToken rejects when the printer is unreachable` — declared with `{ skip: typeof WebSocket === 'undefined' }` at `tests/signalling.test.mjs:111`. Node v18.20.8 has no global `WebSocket` (`node -e "console.log(typeof WebSocket)"` → `undefined`). This is an environment mismatch, not a test failure or regression.

### 2b. Required Node ≥ 20 binary

`node` resolves to `/home/sheppe/.nvm/versions/node/v18.20.8/bin/node`; `/usr/bin/node` is v26.15.0 (meets the spec's Node ≥ 20 dependency).

Command:

```
cd /home/sheppe/projects/K2-Camera-Widget && /usr/bin/node --test tests/
```

Quoted output (exit 0):

```
✔ encodeOffer produces base64 JSON with type offer (0.807474ms)
✔ encodeOffer carries extra fields (token) (0.100202ms)
✔ decodeAnswer returns normalized answer (0.12079ms)
✔ decodeAnswer tolerates whitespace and keeps explicit type (0.085478ms)
✔ decodeAnswer throws on malformed payload (0.355507ms)
✔ decodeAnswer throws on empty body (0.093228ms)
✔ buildSignallingUrls: legacy firmware -> port 8000 only (0.474162ms)
✔ buildSignallingUrls: encrypted firmware -> http 80 then https videoPort (0.090651ms)
✔ buildSignallingUrls: brackets IPv6 hosts (0.119126ms)
✔ makeCandidatesNumeric replaces .local candidates with reserved address (0.231063ms)
✔ filterCrealitySdp keeps only the last dynamic H.264 payload and shared attrs (0.249809ms)
✔ filterCrealitySdp falls back to original SDP when no dynamic H264 exists (0.067429ms)
✔ parseFeatures returns array or empty (0.106626ms)
✔ extractVideoToken reads and trims the token (0.094369ms)
✔ requestVideoToken rejects when the printer is unreachable (11.769955ms)
ℹ tests 15
ℹ suites 0
ℹ pass 15
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 88.636239
```

**15 pass, 0 fail** — meets the stated expectation under the spec-compliant Node version.

---

## Check 3 — Static checks (`node --check` on all `.mjs` in `src/viewer/`)

**Result: PASS**

Command:

```
cd /home/sheppe/projects/K2-Camera-Widget && node --version && for f in src/viewer/*.mjs; do node --check "$f" && echo "PASS node --check $f"; done
```

Quoted output (exit 0):

```
v18.20.8
PASS node --check src/viewer/app.mjs
PASS node --check src/viewer/client.mjs
PASS node --check src/viewer/signalling.mjs
PASS node --check src/viewer/telemetry.mjs
```

Re-run with `/usr/bin/node` v26.15.0 (`/usr/bin/node --check`):

```
v26.15.0
PASS src/viewer/app.mjs
PASS src/viewer/client.mjs
PASS src/viewer/signalling.mjs
PASS src/viewer/telemetry.mjs
```

All four `.mjs` files in `src/viewer/` pass syntax check under both installed Node versions.

---

## Check 4 — Requirements review (R1–R8, `docs/PLAN.md`)

Legend: **PASS** = requirement fully evidenced in code; **PARTIAL** = implementing code exists for part of the requirement but at least one stated behaviour is not enforced/visible.

| Req | Requirement (short) | Status | Key evidence (file:line) |
|---|---|---|---|
| R1 | Frame-freshness watchdog (5 s rVFC + byte rate → stall → teardown → reconnect) | PASS | `client.mjs:13`, `198-207`, `212-219`, `234-244`, `256-258` |
| R2 | Connection-state watchdog (`failed`/`disconnected` → teardown → reconnect) | PASS | `client.mjs:86`, `156-167` |
| R3 | Fresh `RTCPeerConnection` + fresh token on every (re)connect | PASS | `client.mjs:60-65`, `81`, `84`, `104-107`, `147` |
| R4 | Exponential backoff 1→2→4… cap 30 s, ±25 % jitter, reset after 30 s healthy | PASS | `client.mjs:14-16`, `179`, `238-240`, `268-270` |
| R5 | Pre-media failure cap: 3 media-less attempts → terminal error, not infinite loop | **PARTIAL** | cap exists at `client.mjs:17`, `250-254`; bypassed at `135-140` and `158-164` (see Defect 1) |
| R6 | One session at a time; new connect tears down previous; attempt guards cancel stale work | PASS | `client.mjs:58-65`, `74-76`, `82`, `98`, `130`, `136`, `148`, `157`, `171`, `210`, `227`, `248`, `262`, `270` |
| R7 | OFF means fully off: PC closed, token socket closed, watchdogs stopped, video released | PASS | `app.mjs:79-81`, `96-98`; `client.mjs:68-72`, `193-196`, `273-277`; `telemetry.mjs:37`, `62` |
| R8 | Status line shows state, byte rate, reconnect count, last-frame age | **PARTIAL** | state/rate/reconnects at `app.mjs:66-77`, `114-119`; last-frame age computed at `client.mjs:52` but never rendered (see Defect 2) |

### R1 — Frame-freshness watchdog

`src/viewer/client.mjs:13`:
```js
const STALL_TIMEOUT_MS = 5000;
```

`src/viewer/client.mjs:198-207` (`requestVideoFrameCallback` tracks last frame timestamp):
```js
_armFrameCallback(myAttempt) {
  const video = this.video;
  if (!video || typeof video.requestVideoFrameCallback !== 'function') return;
  const onFrame = now => {
    if (myAttempt !== this.attempt) return;
    this.lastFrameAt = now;
    video.requestVideoFrameCallback(onFrame);
  };
  video.requestVideoFrameCallback(onFrame);
}
```

`src/viewer/client.mjs:212-219` (`getStats` inbound byte rate):
```js
const stats = await this.pc.getStats();
let bytes = 0;
stats.forEach(report => {
  if (report.type === 'inbound-rtp' && report.kind === 'video') {
    bytes += report.bytesReceived ?? 0;
  }
});
this.bytesRate = this.lastBytes > 0 ? (bytes - this.lastBytes) / (STATS_INTERVAL_MS / 1000) : 0;
```

`src/viewer/client.mjs:234-244` (5 s freshness decision while live):
```js
if (this.state === 'live') {
  const age = this.lastFrameAt > 0 ? performance.now() - this.lastFrameAt : Infinity;
  const frozen = age > STALL_TIMEOUT_MS;
  const silent = this.lastFrameAt === 0 && this.bytesRate === 0;
  if (performance.now() - this.healthySince > HEALTHY_RESET_MS) {
    this.backoff = BASE_BACKOFF_MS;
  }
  if (frozen || silent) {
    this._declareStall(myAttempt, frozen ? 'video frames stopped' : 'no media bytes flowing');
  }
}
```

`src/viewer/client.mjs:256-258` (stall → teardown → reconnect):
```js
this.setState('stalled', reason);
this._teardown();
this._scheduleReconnect(myAttempt);
```

**Tick: PASS.** Frame-age tracking, byte-rate tracking, 5 s threshold, and stall→teardown→reconnect chain all present.

### R2 — Connection-state watchdog

`src/viewer/client.mjs:86`:
```js
pc.addEventListener('connectionstatechange', () => this._onConnectionState(pc, myAttempt));
```

`src/viewer/client.mjs:156-164`:
```js
_onConnectionState(pc, myAttempt) {
  if (myAttempt !== this.attempt || pc !== this.pc) return;
  if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
    if (this.state === 'live' || this.state === 'connecting') {
      this.reconnects += 1;
      this.setState('reconnecting', `connection ${pc.connectionState}`);
      this._teardown();
      this._scheduleReconnect(myAttempt);
    }
```

**Tick: PASS.** `failed`/`disconnected` while live/connecting triggers reconnect count, state change, teardown, reconnect. (The missing cap check on this path is Defect 1 under R5.)

### R3 — Fresh session per connect

`src/viewer/client.mjs:58-65`:
```js
connect() {
  if (this.state !== 'idle' && this.state !== 'error' && this.state !== 'offline') {
    this._teardown();
  }
  this.attempt += 1;
  this.backoff = BASE_BACKOFF_MS;
  this.everLive = false;
  this._runConnect(this.attempt);
}
```

`src/viewer/client.mjs:81` (`_getSession` per connect) and `:84` (brand-new peer connection per run):
```js
const session = await this._getSession(myAttempt);
...
const pc = new RTCPeerConnection({ iceServers: [] });
```

`src/viewer/client.mjs:147` (`requestVideoToken` called inside `_getSession` for every non-legacy connect):
```js
const session = await requestVideoToken(this.host, timeoutMs);
```

`src/viewer/client.mjs:104-107` (fresh token carried in the offer):
```js
const body = encodeOffer(
  prepareOffer(pc.localDescription.sdp),
  encrypted ? { token: session.token } : {}
);
```

**Tick: PASS.** Each `_runConnect` (including reconnect timers) calls `_getSession` → `requestVideoToken` and constructs a new `RTCPeerConnection`; old sessions are closed first.

### R4 — Backoff with jitter, reset after healthy period

`src/viewer/client.mjs:14-16`:
```js
const HEALTHY_RESET_MS = 30000;
const BASE_BACKOFF_MS = 1000;
const MAX_BACKOFF_MS = 30000;
```

`src/viewer/client.mjs:268-270`:
```js
const delay = Math.min(this.backoff, MAX_BACKOFF_MS) * (0.75 + Math.random() * 0.5);
this.backoff = Math.min(this.backoff * 2, MAX_BACKOFF_MS);
setTimeout(() => { if (myAttempt === this.attempt) this._runConnect(myAttempt); }, delay);
```

`src/viewer/client.mjs:179` (healthy timer starts on track) and `:238-240` (reset after 30 s healthy):
```js
this.healthySince = performance.now();
```
```js
if (performance.now() - this.healthySince > HEALTHY_RESET_MS) {
  this.backoff = BASE_BACKOFF_MS;
}
```

**Tick: PASS.** 1 s base, doubling capped at 30 s, ×0.75–×1.25 jitter, reset to base after 30 s live.

### R5 — Pre-media failure cap

**Implemented for the watchdog-declared stall path only.**

`src/viewer/client.mjs:17`:
```js
const MAX_PREMEDIA_ATTEMPTS = 3;
```

`src/viewer/client.mjs:250-254` (inside `_declareStall`):
```js
if (!this.everLive && this.reconnects >= MAX_PREMEDIA_ATTEMPTS) {
  this._teardown();
  this.setState('error',
    `no video after ${this.reconnects} attempts — check the printer, and try Connection mode = Token`);
  return;
}
```

Counter semantics: `everLive` false at `:38`, reset at `:64`, set true at `:177`; `reconnects` reset at `:178`, incremented in `_declareStall` (`:249`) and `_onConnectionState` (`:160`).

**Gap — paths that never deliver a frame but never reach `_declareStall`:**

`src/viewer/client.mjs:135-140` (`_runConnect` catch — signalling/HTTP/token/no-H264 errors):
```js
} catch (error) {
  if (myAttempt !== this.attempt) return;
  this._teardown();
  this.setState('error', error.message);
  this._scheduleReconnect(myAttempt);
}
```
`reconnects` is not incremented here and `MAX_PREMEDIA_ATTEMPTS` is not checked; `_scheduleReconnect` loops indefinitely (delay capped at 30 s).

`src/viewer/client.mjs:158-164` (`_onConnectionState` — `failed`/`disconnected`):
```js
if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
  if (this.state === 'live' || this.state === 'connecting') {
    this.reconnects += 1;
    this.setState('reconnecting', `connection ${pc.connectionState}`);
    this._teardown();
    this._scheduleReconnect(myAttempt);
  }
```
It increments `reconnects` but never compares it with `MAX_PREMEDIA_ATTEMPTS`; it schedules a reconnect unconditionally. On an unreachable host, rejected signalling, or ICE failure before media, the viewer retries forever instead of entering the terminal error state with the actionable "try Connection mode = Token" text.

**Tick: PARTIAL — Defect 1.** The cap and error text exist and are reachable when `_checkHealth` (connecting-no-media or live-frozen) calls `_declareStall`, but not for signalling failures or connection-state failures.

### R6 — One session at a time

`src/viewer/client.mjs:58-65` — `connect()` calls `_teardown()` and increments `attempt` before starting a new run (quoted under R3).

`src/viewer/client.mjs:74-76`:
```js
async _runConnect(myAttempt) {
  if (myAttempt !== this.attempt) return;
  this._teardown();
```

Stale-async guards on `attempt` (and pc identity where applicable):
- `client.mjs:82` `if (myAttempt !== this.attempt) return;` (after `_getSession`)
- `client.mjs:98` after `waitForIce`
- `client.mjs:130` after signalling fetch
- `client.mjs:136` in `_runConnect` catch
- `client.mjs:148` in `_getSession`
- `client.mjs:157` `if (myAttempt !== this.attempt || pc !== this.pc) return;`
- `client.mjs:171` `if (myAttempt !== this.attempt || event.track.kind !== 'video') return;`
- `client.mjs:210` `_sampleStats` guard
- `client.mjs:227` `_checkHealth` guard
- `client.mjs:248` `_declareStall` guard
- `client.mjs:262` `_scheduleReconnect` guard
- `client.mjs:270` `setTimeout(() => { if (myAttempt === this.attempt) this._runConnect(myAttempt); }, delay);`

Manual disconnect also invalidates the generation (`client.mjs:68-72`, quoted under R7).

**Tick: PASS.** Every new connect/disconnect bumps the attempt counter and tears down the active session; all async continuations check the counter before touching state.

### R7 — OFF means fully off

`src/viewer/app.mjs:79-81` (toggle off → `stop()`):
```js
toggle.addEventListener('change', () => {
  if (toggle.checked) start(); else stop();
});
```

`src/viewer/app.mjs:96-98`:
```js
function stop() {
  client.disconnect();
}
```

`src/viewer/client.mjs:68-72`:
```js
disconnect() {
  this.attempt += 1;
  this._teardown();
  this.setState('idle');
}
```

`src/viewer/client.mjs:273-277` (closes peer connection, stops watchdogs, releases video):
```js
_teardown() {
  this._stopHealthMonitors();
  if (this.pc) { try { this.pc.close(); } catch { /* already closed */ } this.pc = null; }
  if (this.video) this.video.srcObject = null;
}
```

`src/viewer/client.mjs:193-196` (timer cleanup):
```js
_stopHealthMonitors() {
  if (this.statsTimer) { clearInterval(this.statsTimer); this.statsTimer = null; }
  if (this.watchdogTimer) { clearInterval(this.watchdogTimer); this.watchdogTimer = null; }
}
```

Token socket closed before `requestVideoToken` resolves/rejects — `src/viewer/telemetry.mjs:62` (success) and `:37` (failure):
```js
try { ws.close(); } catch { /* already closed */ }
```

**Tick: PASS.** `disconnect()` invalidates the attempt counter, closes the `RTCPeerConnection`, stops both health timers, clears `video.srcObject`, sets state `idle` (app clears toggle on `idle`, `app.mjs:75`); the token WebSocket is closed before the token promise settles. (Live "Disconnect with browser… Stop streaming" printer-side log is coordinator-gated and out of scope here.)

### R8 — Observability

`src/viewer/client.mjs:47-56`:
```js
getStatus() {
  return {
    state: this.state,
    reconnects: this.reconnects,
    bytesRate: this.bytesRate,
    lastFrameAge: this.lastFrameAt > 0 ? Math.round(performance.now() - this.lastFrameAt) : -1,
    host: this.host,
    mode: this.mode,
  };
}
```

`src/viewer/app.mjs:66-77` (status line renders state + detail and state transitions):
```js
function setStatus(text, detail = '') {
  statusLine.textContent = detail ? `${text} — ${detail}` : text;
  statusLine.dataset.state = text;
}

client.addEventListener('state', event => {
  const { state, detail } = event.detail;
  setStatus(state, detail || '');
  if (state === 'live') { toggle.checked = true; }
  else if (state === 'idle') { toggle.checked = false; }
  logLine(`state: ${state}${detail ? ` (${detail})` : ''}`);
});
```

`src/viewer/app.mjs:114-119` (live status line shows byte rate + reconnect count):
```js
setInterval(() => {
  if (client.state === 'live') {
    const s = client.getStatus();
    setStatus('live', `${(s.bytesRate / 1024).toFixed(0)} KB/s · reconnects ${s.reconnects}`);
  }
}, 2000);
```

`src/viewer/app.mjs:126` exposes status (including `lastFrameAge`) through the QWebChannel API:
```js
getStatus: () => client.getStatus(),
```

**Gap:** `lastFrameAge` is computed in `getStatus()` (`client.mjs:52`) but is never written to the viewer status line (or debug log) in `app.mjs` / `viewer.html`. Verified by grep — `lastFrameAge` appears only at `src/viewer/client.mjs:52`; the status line displays state, byte rate, and reconnect count only.

**Tick: PARTIAL — Defect 2.** Status line shows state, byte rate, and reconnect count; last-frame age is exposed programmatically via `getStatus()` but not shown on the status line as R8 requires.

---

## Defects

1. **P1 — `src/viewer/client.mjs:135-140` and `src/viewer/client.mjs:158-164`** (cap defined at `:17`, enforced only at `:250-254`)
   R5 pre-media failure cap is enforced only inside `_declareStall()`. The `_runConnect` catch block (signalling/HTTP/fetch/no-token/no-H264 errors) schedules a reconnect without incrementing `reconnects` or checking `MAX_PREMEDIA_ATTEMPTS`; `_onConnectionState` increments `reconnects` on `failed`/`disconnected` but also schedules a reconnect without checking the cap. Three consecutive attempts that never deliver a frame via those paths loop forever (30 s capped backoff) instead of entering the terminal error state with the actionable "try Connection mode = Token" message. Fix requires amending the spec code block (implementation matches spec verbatim); coordinator decision.

2. **P2 — `src/viewer/app.mjs:117`** (status rendering; `lastFrameAge` computed at `src/viewer/client.mjs:52`)
   R8 requires the viewer status line to show last-frame age. The status line shows state (`app.mjs:71-77`) and `KB/s · reconnects N` (`app.mjs:114-119`), while `lastFrameAge` is only returned by `getStatus()` (`client.mjs:52`, exposed at `app.mjs:126`) and never rendered in the page. Fix requires amending the spec code block; implementation matches spec verbatim.

*Both defects are present in the spec's own code blocks (`docs/spec/03-viewer.md`), which the engineer transcribed exactly (Check 1 PASS). Remediation needs coordinator spec amendment or an explicit waiver; the engineer cannot fix them without deviating from the authoritative spec.*

---

## Environment & observations

- **Node on PATH is v18.20.8** (`/home/sheppe/.nvm/versions/node/v18.20.8/bin/node`), below the spec's Node ≥ 20 dependency. `/usr/bin/node` is v26.15.0. Literal `node --test tests/` on PATH node: 15 tests, 14 pass, 1 skipped, 0 fail. With `/usr/bin/node --test tests/`: 15 pass, 0 fail, 0 skipped. The skipped test is gated on `typeof WebSocket === 'undefined'` (`tests/signalling.test.mjs:111`), not a code regression. Recommend running verification/CI with Node ≥ 20.
- Git history when verified: `f55da9c` (engineer phase 03 commit — exactly the 3 files, 503 insertions), `7140f45` (phase-02 protocol layer committed by coordinator), `aaaeb26` (goal docs). `git show --stat f55da9c` confirms no files outside `src/viewer/{client.mjs,app.mjs,viewer.html}` were touched by the engineer.

---

## Final verdict

**NO-SHIP**

Reason: two PLAN requirement gaps are evidenced against the delivered code — Defect 1 (R5, P1: pre-media failure cap bypassed on signalling and connection-state failure paths → infinite reconnect loop) and Defect 2 (R8, P2: last-frame age not shown on the status line). Spec fidelity, unit tests (under Node ≥ 20), and static checks all PASS; the defects originate in `docs/spec/03-viewer.md` itself, so the coordinator must either amend the spec (then engineer re-implements) or explicitly waive R5/R8 for phase 03, after which the implementation is ship-ready.
