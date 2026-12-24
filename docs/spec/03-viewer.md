# Phase 03 — Standalone viewer with anti-freeze client

**Context:** You are implementing the K2 Camera Widget. Repo root: `~/projects/K2-Camera-Widget`. Phases 01–02 are done: git repo exists, `src/viewer/signalling.mjs` and `src/viewer/telemetry.mjs` exist and their unit tests pass. This phase creates the standalone browser viewer: the WebRTC session manager with the anti-freeze watchdog (`client.mjs`), the UI wiring (`app.mjs`), and the page (`viewer.html`). Type every file exactly.

## Dependencies

- Node ≥ 20 (already used in phase 02), Python 3, and a Chromium browser. Check: `command -v python3 chromium google-chrome`. If none of the browsers exist: `sudo pacman -S --needed chromium`.

## Files to create

### File 1: `src/viewer/client.mjs`

```js
// SPDX-FileCopyrightText: 2026 K2 Camera Widget contributors
// SPDX-License-Identifier: GPL-2.0-or-later

// K2CameraClient — WebRTC session manager for the Creality K2 camera.
// Anti-freeze design (docs/PLAN.md, requirements R1-R8):
//   * fresh RTCPeerConnection + fresh token on every connect
//   * frame-freshness watchdog (requestVideoFrameCallback + bytes stats)
//   * connection-state watchdog
//   * exponential backoff with jitter, reset after a healthy period
//   * hard cap: 3 consecutive pre-media failures -> terminal error state
import {
  encodeOffer, decodeAnswer, prepareOffer, buildSignallingUrls, formatHost,
  sanitizeAnswerSdp,
} from './signalling.mjs';
import { requestVideoToken, fetchPrinterInfo } from './telemetry.mjs';

const STALL_TIMEOUT_MS = 5000;
const HEALTHY_RESET_MS = 30000;
const BASE_BACKOFF_MS = 1000;
const MAX_BACKOFF_MS = 30000;
const MAX_PREMEDIA_ATTEMPTS = 3;
const STATS_INTERVAL_MS = 2000;

// Terminal (non-transient) failures — misconfiguration the user must fix.
// Connectivity failures (printer off/unreachable) are NOT terminal: the
// viewer shows 'offline' and keeps retrying on backoff so it self-heals
// when the printer returns.
class K2TerminalError extends Error {}

export class K2CameraClient extends EventTarget {
  constructor({ host = '', mode = 'auto' } = {}) {
    super();
    this.host = host;
    this.mode = mode; // 'auto' | 'legacy' | 'token'
    this.video = null; // <video> element, assigned by the host UI
    this.shouldReconnect = () => true;
    this.state = 'idle'; // idle|connecting|live|stalled|reconnecting|offline|error
    this.detail = '';
    this.attempt = 0;
    this.pc = null;
    this.statsTimer = null;
    this.watchdogTimer = null;
    this.lastFrameAt = 0;
    this.lastBytes = 0;
    this.bytesRate = 0;
    this.reconnects = 0;
    this.backoff = BASE_BACKOFF_MS;
    this.healthySince = 0;
    this.everLive = false;
    this.connectStartedAt = 0;
  }

  setState(state, detail = '') {
    this.state = state;
    this.detail = detail;
    this.dispatchEvent(new CustomEvent('state', { detail: { state, detail } }));
  }

  getStatus() {
    return {
      state: this.state,
      detail: this.detail,
      reconnects: this.reconnects,
      bytesRate: this.bytesRate,
      lastFrameAge: this.lastFrameAt > 0 ? Math.round(performance.now() - this.lastFrameAt) : -1,
      host: this.host,
      mode: this.mode,
    };
  }

  connect() {
    if (this.state !== 'idle' && this.state !== 'error' && this.state !== 'offline') {
      this._teardown();
    }
    this.attempt += 1;
    this.backoff = BASE_BACKOFF_MS;
    this.everLive = false;
    this._runConnect(this.attempt);
  }

  disconnect() {
    this.attempt += 1;
    this._teardown();
    this.setState('idle');
  }

  async _runConnect(myAttempt) {
    if (myAttempt !== this.attempt) return;
    this._teardown();
    this.setState('connecting');
    this.connectStartedAt = performance.now();

    try {
      const session = await this._getSession(myAttempt);
      if (myAttempt !== this.attempt) return;

      const pc = new RTCPeerConnection({ iceServers: [] });
      this.pc = pc;
      pc.addEventListener('connectionstatechange', () => this._onConnectionState(pc, myAttempt));
      pc.addEventListener('track', event => this._onTrack(event, myAttempt));

      const transceiver = pc.addTransceiver('video', { direction: 'sendrecv' });
      const codecs = (typeof RTCRtpReceiver.getCapabilities === 'function'
        ? RTCRtpReceiver.getCapabilities('video')?.codecs : null) ?? [];
      const h264 = codecs.filter(c => c.mimeType.toLowerCase() === 'video/h264');
      if (!h264.length) throw new K2TerminalError('camera: no H.264 WebRTC decoder in this browser');
      if (typeof transceiver.setCodecPreferences === 'function') transceiver.setCodecPreferences(h264);

      await pc.setLocalDescription(await pc.createOffer());
      await waitForIce(pc);
      if (myAttempt !== this.attempt) return;

      const encrypted = session.features.includes('videoInfo.videoEncryption');
      if (encrypted && !session.token) {
        throw new K2TerminalError('camera: firmware requires a video token but the printer sent none');
      }
      const body = encodeOffer(
        prepareOffer(pc.localDescription.sdp),
        encrypted ? { token: session.token } : {}
      );
      const urls = this.mode === 'legacy'
        ? [`http://${formatHost(this.host)}:8000/call/webrtc_local`]
        : buildSignallingUrls(this.host, session.features, session.videoPort);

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
      if (myAttempt !== this.attempt) return;

      const { sdp: cleanSdp, dropped } = sanitizeAnswerSdp(answer.sdp);
      await pc.setRemoteDescription(new RTCSessionDescription({ type: answer.type, sdp: cleanSdp }));
      if (dropped > 0) {
        console.log(`[k2] dropped ${dropped} TCP candidate(s) from the printer answer`);
      }
      if (this.state !== 'live') {
        this.setState('connecting', 'negotiated; waiting for video');
      }
      this._startHealthMonitors(myAttempt);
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
  }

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
    } else if (pc.connectionState === 'connected' && this.state !== 'live') {
      this.setState('connecting', 'ICE/DTLS connected; waiting for media');
    }
  }

  _onTrack(event, myAttempt) {
    if (myAttempt !== this.attempt || event.track.kind !== 'video') return;
    const stream = event.streams[0] || new MediaStream([event.track]);
    if (this.video) {
      this.video.srcObject = stream;
      this.video.play().catch(() => { /* muted autoplay should succeed */ });
    }
    this.everLive = true;
    this.reconnects = 0;
    this.healthySince = performance.now();
    this.setState('live');
  }

  _startHealthMonitors(myAttempt) {
    this._stopHealthMonitors();
    this.lastFrameAt = 0;
    this.lastBytes = 0;
    this.bytesRate = 0;
    this._armFrameCallback(myAttempt);
    this.statsTimer = setInterval(() => this._sampleStats(myAttempt), STATS_INTERVAL_MS);
    this.watchdogTimer = setInterval(() => this._checkHealth(myAttempt), 1000);
  }

  _stopHealthMonitors() {
    if (this.statsTimer) { clearInterval(this.statsTimer); this.statsTimer = null; }
    if (this.watchdogTimer) { clearInterval(this.watchdogTimer); this.watchdogTimer = null; }
  }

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

  async _sampleStats(myAttempt) {
    if (myAttempt !== this.attempt || !this.pc) return;
    try {
      const stats = await this.pc.getStats();
      let bytes = 0;
      stats.forEach(report => {
        if (report.type === 'inbound-rtp' && report.kind === 'video') {
          bytes += report.bytesReceived ?? 0;
        }
      });
      this.bytesRate = this.lastBytes > 0 ? (bytes - this.lastBytes) / (STATS_INTERVAL_MS / 1000) : 0;
      this.lastBytes = bytes;
    } catch {
      // stats unavailable; the frame watchdog still runs
    }
  }

  _checkHealth(myAttempt) {
    if (myAttempt !== this.attempt) return;
    if (this.state === 'connecting') {
      if (this.lastFrameAt === 0 && this.bytesRate === 0 &&
          performance.now() - this.connectStartedAt > STALL_TIMEOUT_MS) {
        this._declareStall(myAttempt, 'no media arrived after negotiation');
      }
      return;
    }
    if (this.state === 'live') {
      if (performance.now() - this.healthySince > HEALTHY_RESET_MS) {
        this.backoff = BASE_BACKOFF_MS;
      }
      const haveFrames = this.lastFrameAt > 0;
      const frozen = haveFrames && (performance.now() - this.lastFrameAt) > STALL_TIMEOUT_MS;
      const bytesSilent = !haveFrames && this.bytesRate === 0 &&
        (performance.now() - this.healthySince) > STALL_TIMEOUT_MS;
      if (frozen || bytesSilent) {
        this._declareStall(myAttempt, frozen ? 'video frames stopped' : 'no media bytes flowing');
      }
    }
  }

  _declareStall(myAttempt, reason) {
    if (myAttempt !== this.attempt) return;
    this.reconnects += 1;
    if (!this.everLive && this.reconnects >= MAX_PREMEDIA_ATTEMPTS) {
      this._teardown();
      this.setState('error',
        `no video after ${this.reconnects} attempts — check the printer, and try Connection mode = Token`);
      return;
    }
    this.setState('stalled', reason);
    this._teardown();
    this._scheduleReconnect(myAttempt);
  }

  _scheduleReconnect(myAttempt) {
    if (myAttempt !== this.attempt) return;
    if (!this.shouldReconnect()) {
      this.setState('idle', 'auto-reconnect is off');
      return;
    }
    if (this.state !== 'offline') {
      this.setState('reconnecting');
    }
    const delay = Math.min(this.backoff, MAX_BACKOFF_MS) * (0.75 + Math.random() * 0.5);
    this.backoff = Math.min(this.backoff * 2, MAX_BACKOFF_MS);
    setTimeout(() => { if (myAttempt === this.attempt) this._runConnect(myAttempt); }, delay);
  }

  _teardown() {
    this._stopHealthMonitors();
    if (this.pc) { try { this.pc.close(); } catch { /* already closed */ } this.pc = null; }
    if (this.video) this.video.srcObject = null;
  }
}

function waitForIce(pc, timeoutMs = 3000) {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise(resolve => {
    const timer = setTimeout(resolve, timeoutMs);
    pc.addEventListener('icegatheringstatechange', () => {
      if (pc.iceGatheringState === 'complete') { clearTimeout(timer); resolve(); }
    });
  });
}
```

### File 2: `src/viewer/app.mjs`

```js
// SPDX-FileCopyrightText: 2026 K2 Camera Widget contributors
// SPDX-License-Identifier: GPL-2.0-or-later

import { K2CameraClient } from './client.mjs';

const $ = id => document.getElementById(id);
const video = $('camera');
const toggle = $('toggle');
const reconnectBtn = $('reconnect');
const debugToggle = $('debugToggle');
const settingsToggle = $('settingsToggle');
const debugBox = $('debug');
const statusLine = $('status');
const settingsPanel = $('settingsPanel');
const hostField = $('hostField');
const modeField = $('modeField');
const fitField = $('fitField');
const autoReconnectField = $('autoReconnectField');
const placeholder = $('placeholder');

const STORAGE_KEY = 'k2camerawidget.config';
const ACTIVE_STATES = ['connecting', 'live', 'stalled', 'reconnecting', 'offline'];

const client = new K2CameraClient({ host: '', mode: 'auto' });
client.video = video;
client.shouldReconnect = () => config.autoReconnect;

const log = [];
function logLine(message) {
  log.push(`${new Date().toLocaleTimeString()} ${message}`);
  if (log.length > 200) log.shift();
  debugBox.textContent = log.join('\n');
  console.log(`[k2] ${message}`);
}

function loadConfig() {
  try {
    return Object.assign(
      { host: '', mode: 'auto', autoReconnect: true, videoFit: 'contain' },
      JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
    );
  } catch {
    return { host: '', mode: 'auto', autoReconnect: true, videoFit: 'contain' };
  }
}

let config = loadConfig();

function saveConfig() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  video.style.objectFit = config.videoFit;
}

function applyConfig(next, { persist = true } = {}) {
  if (typeof next.host === 'string') config.host = next.host.trim();
  if (['auto', 'legacy', 'token'].includes(next.mode)) config.mode = next.mode;
  if (typeof next.autoReconnect === 'boolean') config.autoReconnect = next.autoReconnect;
  if (['contain', 'cover'].includes(next.videoFit)) config.videoFit = next.videoFit;
  if (persist) saveConfig();
  syncForm();
}

function syncForm() {
  hostField.value = config.host;
  modeField.value = config.mode;
  fitField.value = config.videoFit;
  autoReconnectField.checked = config.autoReconnect;
  video.style.objectFit = config.videoFit;
}

const STATE_TEXT = {
  idle: 'off',
  connecting: 'connecting…',
  live: 'live',
  stalled: 'stalled',
  reconnecting: 'reconnecting…',
  offline: 'printer offline',
  error: 'error',
};

function friendlyDetail(detail) {
  const text = String(detail || '').replace(/^camera:\s*/, '');
  if (/ICE\/DTLS connected|negotiated; waiting|no media arrived after negotiation/i.test(text)) {
    return 'waiting for video';
  }
  if (/video frames stopped|no media bytes flowing/i.test(text)) {
    return 'feed frozen';
  }
  if (/failed to fetch|networkerror|load failed|timed out/i.test(text)) {
    return 'check printer power and IP';
  }
  if (/token error|HTTP 40[13]/i.test(text)) {
    return 'printer rejected token — set mode to Token';
  }
  if (/requires a video token/i.test(text)) {
    return 'firmware needs a token — set mode to Token';
  }
  if (/no video|no media/i.test(text)) {
    return 'no video — check printer, use Token mode';
  }
  if (/H\.264/i.test(text)) {
    return 'no H.264 decoder in this viewer';
  }
  if (/^connection (failed|disconnected)/i.test(text)) {
    return 'connection dropped';
  }
  return text;
}

function setStatus(state, detail = '') {
  const label = STATE_TEXT[state] || state;
  statusLine.textContent = detail ? `${label} — ${detail}` : label;
  statusLine.dataset.state = state;
}

client.addEventListener('state', event => {
  const { state, detail } = event.detail;
  const rawDetail = detail || '';
  setStatus(state, friendlyDetail(rawDetail));
  toggle.checked = ACTIVE_STATES.includes(state);
  placeholder.hidden = state !== 'idle';
  logLine(`state: ${state}${rawDetail ? ` (${rawDetail})` : ''}`);
});

toggle.addEventListener('change', () => {
  if (toggle.checked) start(); else stop();
});

function start() {
  if (!config.host) {
    settingsPanel.hidden = false;
    client.setState('error', document.body.classList.contains('embedded')
      ? 'Set printer IP: click Set IP…'
      : 'Set the printer IP in Settings');
    return;
  }
  client.host = config.host;
  client.mode = config.mode;
  client.connect();
}

function stop() {
  client.disconnect();
}

reconnectBtn.addEventListener('click', () => {
  if (!config.host) {
    settingsPanel.hidden = false;
    setStatus('error', 'Set the printer IP in Settings');
    return;
  }
  client.host = config.host;
  client.mode = config.mode;
  client.connect();
});

hostField.addEventListener('change', () => applyConfig({ host: hostField.value }));
modeField.addEventListener('change', () => applyConfig({ mode: modeField.value }));
fitField.addEventListener('change', () => applyConfig({ videoFit: fitField.value }));
autoReconnectField.addEventListener('change', () => applyConfig({ autoReconnect: autoReconnectField.checked }));
settingsToggle.addEventListener('click', () => { settingsPanel.hidden = !settingsPanel.hidden; });
debugToggle.addEventListener('click', () => { debugBox.hidden = !debugBox.hidden; });

setInterval(() => {
  if (client.state === 'live') {
    const s = client.getStatus();
    const age = s.lastFrameAge >= 0 ? `${(s.lastFrameAge / 1000).toFixed(1)}s` : '—';
    setStatus('live', `${(s.bytesRate / 1024).toFixed(0)} KB/s · age ${age} · reconnects ${s.reconnects}`);
  }
}, 2000);

// API driven by the Plasma widget (runJavaScript + 1 s status polling).
window.k2 = {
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
  setSwitch: on => {
    if (on) start(); else stop();
  },
  getStatus: () => {
    const status = client.getStatus();
    return { ...status, detail: friendlyDetail(status.detail || '') };
  },
  connect: () => {
    if (config.host) {
      client.host = config.host;
      client.mode = config.mode;
      client.connect();
    }
  },
  disconnect: () => client.disconnect(),
};

syncForm();
logLine('viewer ready');
if (config.host && new URLSearchParams(location.search).get('autoconnect') === '1') start();
```

### File 3: `src/viewer/viewer.html`

```html
<!doctype html>
<!-- SPDX-FileCopyrightText: 2026 K2 Camera Widget contributors -->
<!-- SPDX-License-Identifier: GPL-2.0-or-later -->
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>K2 Camera</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  html, body { height: 100%; margin: 0; overflow: hidden; background: #0c0e10; color: #e8ecef;
               font-family: ui-sans-serif, system-ui, sans-serif; }
  #camera { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; background: #000; }
  .controls { position: absolute; top: 10px; right: 10px; display: flex; flex-wrap: wrap;
              justify-content: flex-end; gap: 8px; z-index: 3; align-items: center;
              max-width: calc(100% - 20px); }
  .panel { position: absolute; z-index: 4; background: rgba(15, 19, 22, .94);
           border: 1px solid rgba(255, 255, 255, .12); border-radius: 10px; padding: 14px; }
  #settingsPanel { top: 52px; left: 10px; width: min(260px, calc(100% - 20px)); }
  #settingsPanel label { display: block; font-size: 12px; margin: 8px 0 4px; color: #9fb2bd; }
  #settingsPanel input, #settingsPanel select { width: 100%; color: inherit; background: rgba(255,255,255,.08);
      border: 1px solid rgba(255,255,255,.2); border-radius: 6px; padding: 5px 7px; }
  #debug { left: 10px; right: 10px; bottom: 34px; max-height: 35vh; overflow: auto; margin: 0;
           font: 11px/1.45 ui-monospace, monospace; white-space: pre-wrap; }
  #status { position: absolute; left: 10px; bottom: 10px; z-index: 3; font-size: 13px; color: #9fb2bd;
            background: rgba(12, 14, 16, .82); padding: 3px 8px; border-radius: 6px;
            max-width: calc(100% - 20px); }
  #status[data-state="live"] { color: #58dfa0; }
  #status[data-state="error"], #status[data-state="offline"] { color: #ff7373; }
  #status[data-state="stalled"], #status[data-state="reconnecting"], #status[data-state="connecting"] { color: #ffbd59; }
  button { padding: 7px 11px; border: 1px solid rgba(255, 255, 255, .2); border-radius: 8px;
           background: rgba(12, 14, 16, .82); color: inherit; cursor: pointer; }
  button:hover { background: rgba(12, 14, 16, .95); }
  button:focus-visible, input:focus-visible, select:focus-visible { outline: 2px solid #58dfa0; outline-offset: 2px; }
  body.embedded .controls,
  body.embedded #status,
  body.embedded #settingsPanel,
  body.embedded #placeholder,
  body.embedded #debug { display: none !important; }
  #placeholder { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
                 font-size: 14px; color: #9fb2bd; z-index: 2; pointer-events: none; }
  [hidden] { display: none !important; }
</style>
</head>
<body>
<video id="camera" autoplay muted playsinline></video>
<div id="placeholder">Camera off</div>

<div class="controls">
  <button id="settingsToggle" type="button">Settings</button>
  <button id="debugToggle" type="button">Debug</button>
  <button id="reconnect" type="button">Reconnect</button>
  <label><input type="checkbox" id="toggle"> Camera</label>
</div>

<div id="settingsPanel" class="panel" hidden>
  <label for="hostField">Printer IP address</label>
  <input id="hostField" type="text" placeholder="192.168.1.50">
  <p style="margin:4px 0 0; font-size:11px; color:#9fb2bd;">The printer's LAN address only — no http:// and no port.</p>
  <label for="modeField">Connection mode</label>
  <select id="modeField">
    <option value="auto">Auto detect</option>
    <option value="legacy">Legacy (port 8000)</option>
    <option value="token">Token (newer firmware)</option>
  </select>
  <p style="margin:4px 0 0; font-size:11px; color:#9fb2bd;">Leave on Auto detect. If the feed still stays off, try Token.</p>
  <label><input id="autoReconnectField" type="checkbox" checked> Auto-reconnect on stall/drop</label>
  <label for="fitField">Video fit</label>
  <select id="fitField">
    <option value="contain">Contain (letterbox — shows the whole frame)</option>
    <option value="cover">Cover (fills the view — crops edges)</option>
  </select>
</div>

<pre id="debug" hidden></pre>
<div id="status" data-state="idle">off</div>

<script type="module" src="app.mjs"></script>
</body>
</html>
```

## Verification

**Step 1 — Serve the viewer locally**

```bash
cd ~/projects/K2-Camera-Widget
python3 -m http.server 8123 -d src/viewer
```

Leave it running. In Chromium, open `http://127.0.0.1:8123/viewer.html`.
(Note: it must be served over HTTP — ES modules do not load from `file://`.)

**Step 2 — Manual integration test against the real printer**

1. Click **Settings**, enter your K2's IP address.
2. Tick the **Camera** checkbox.
3. Expected: status goes `connecting` → `live` within ~2 s, and live video renders with a byte-rate readout like `512 KB/s · reconnects 0`.
4. Untick **Camera**. Expected: status → `off`; open **Debug** and confirm `state: idle`. The printer-side stream stops.
5. Tick again. Expected: fresh `connecting` → `live` cycle, no leftover sessions.

**Step 3 — Stall drill (proves the anti-freeze watchdog)**

With live video running, in another terminal:

```bash
PRINTER_IP=192.168.1.50   # your printer's real IP
sudo iptables -I INPUT -p udp -s $PRINTER_IP -j DROP   # freeze the video
```

Expected within ~5 s: status `stalled (video frames stopped)` → `reconnecting`, repeated attempts with growing delays. Then restore:

```bash
sudo iptables -D INPUT -p udp -s $PRINTER_IP -j DROP   # restore video
```

Expected: `live` returns within ~10 s without touching the page.

**Step 4 — Commit**

```bash
git add src/viewer && git commit -m "feat: standalone viewer with anti-freeze watchdog client"
```

## Definition of Done

- [ ] Live H.264 video from the real printer in Chromium, in the browser, from `http://127.0.0.1:8123/`
- [ ] Toggle off → `state: idle` in the debug log; toggle on → clean reconnect
- [ ] Stall drill: `stalled`/`reconnecting` appear while UDP is blocked, `live` returns after unblocking
- [ ] Commit made with the exact message above

If anything differs from Expected: stop and report. Do not proceed.
