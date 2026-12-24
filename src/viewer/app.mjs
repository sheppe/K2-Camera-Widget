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
