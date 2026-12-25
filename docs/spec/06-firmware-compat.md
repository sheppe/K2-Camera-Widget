# Phase 06 — Firmware compatibility: token-era + legacy, validation matrix

**Context:** You are implementing the K2 Camera Widget. Repo root: `~/projects/K2-Camera-Widget`. Phases 01–05 are done. This phase (a) makes the client prefer the correct token-era port using the printer's `/info` endpoint, (b) adds a test for it, and (c) validates all three connection modes against the real printer, recording results in `docs/compat-matrix.md`.

## Edits to existing files

### Edit 1 — append to `src/viewer/telemetry.mjs`

Append this function at the end of the file (the import of `formatHost` already exists at the top — do not change the imports):

```js
// Probe http://<host>/info — reports videoPort, wssPort and firmware version.
// Used to prefer the right token-era port; returns {} on any failure.
export async function fetchPrinterInfo(host, timeoutMs = 1500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`http://${formatHost(host)}/info`, { signal: controller.signal });
    if (!response.ok) return {};
    const info = await response.json();
    return {
      videoPort: Number(info.videoPort) || 0,
      wssPort: Number(info.wssPort) || 0,
      version: String(info.version || ''),
    };
  } catch {
    return {};
  } finally {
    clearTimeout(timer);
  }
}
```

### Edit 2 — `src/viewer/client.mjs`

Replace the import line

```js
import { requestVideoToken } from './telemetry.mjs';
```

with

```js
import { requestVideoToken, fetchPrinterInfo } from './telemetry.mjs';
```

Replace the entire `_getSession` method

```js
  async _getSession(myAttempt) {
    if (this.mode === 'legacy') return { token: '', features: [], videoPort: 0 };
    try {
      const timeoutMs = this.mode === 'token' ? 7000 : 2500;
      const session = await requestVideoToken(this.host, timeoutMs);
      if (myAttempt !== this.attempt) throw new Error('camera: cancelled');
      return session;
    } catch (error) {
      if (this.mode === 'token') throw error;
      return { token: '', features: [], videoPort: 0 }; // auto mode → try legacy
    }
  }
```

with

```js
  async _getSession(myAttempt) {
    if (this.mode === 'legacy') return { token: '', features: [], videoPort: 0 };
    const infoPromise = fetchPrinterInfo(this.host, 1500);
    try {
      const timeoutMs = this.mode === 'token' ? 7000 : 2500;
      const session = await requestVideoToken(this.host, timeoutMs);
      const info = await infoPromise;
      if (info.videoPort) session.videoPort = session.videoPort || info.videoPort;
      if (myAttempt !== this.attempt) throw new Error('camera: cancelled');
      return session;
    } catch (error) {
      if (this.mode === 'token') throw error;
      return { token: '', features: [], videoPort: 0 }; // auto mode → try legacy
    }
  }
```

### Edit 3 — append to `tests/signalling.test.mjs`

```js
import { fetchPrinterInfo } from '../src/viewer/telemetry.mjs';

test('fetchPrinterInfo returns empty object when unreachable', async () => {
  const info = await fetchPrinterInfo('127.0.0.1', 500);
  assert.deepEqual(info, {});
});
```

(Note: the other imports at the top of the file stay unchanged; add only the new import line above the tests and this test at the end.)

### File 4 — create `docs/compat-matrix.md`

```markdown
# Firmware compatibility matrix

Real-printer validation results. Fill in one row per firmware/mode combination tested.

| Date | Printer | Firmware version (/info) | Mode | Result | Notes |
|---|---|---|---|---|---|
|  |  |  | auto |  |  |
|  |  |  | legacy |  |  |
|  |  |  | token |  |  |

Result values: `live` (video renders), `no-media` (connects but no frames),
`error` (message from status line), `offline` (printer unreachable).
```

## Verification

**Step 1 — Unit tests**

```bash
cd ~/projects/K2-Camera-Widget && node --test tests/*.test.mjs
```

Expected: 0 failures (one additional passing test vs. phase 02).

**Step 2 — Rebuild the packaged viewer and reinstall**

```bash
./scripts/sync-viewer.sh
kpackagetool6 --type Plasma/Applet --upgrade src/plasmoid
```

Expected: `wrote ...` then upgrade success. Re-add the widget if plasmashell cached the old package.

**Step 3 — Real-printer mode matrix (manual)**

Find the printer's firmware version:

```bash
curl -s http://PRINTER_IP/info
```

Expected: JSON with `version`, `videoPort`, `wssPort` — record `version` in the matrix.

Then, for each mode (`Auto detect`, `Legacy`, `Token`) in the widget's Configure dialog:

1. Set the mode, apply, toggle ON.
2. Wait up to 30 s. Record the result in `docs/compat-matrix.md` (status line text + whether video renders).
3. Toggle OFF between modes.

Expected: on this user's K2 Pro (post-Nov-2026 firmware), `auto` and `token` must reach `live`; `legacy` is expected to fail with a clear error (never a silent black screen) — record whatever actually happens.

**Step 4 — Commit**

```bash
git add src/viewer tests docs/compat-matrix.md && git commit -m "feat: firmware compatibility probe and validation matrix"
```

## Definition of Done

- [ ] `node --test tests/*.test.mjs` green including the new `fetchPrinterInfo` test
- [ ] Widget reaches `live` on the real printer in `auto` and `token` modes
- [ ] `legacy` mode fails loudly (clear error text), not silently
- [ ] `docs/compat-matrix.md` filled in with firmware version and per-mode results
- [ ] Commit made with the exact message above

If anything differs from Expected: stop and report. Do not proceed.
