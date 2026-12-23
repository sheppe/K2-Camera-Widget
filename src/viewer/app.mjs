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

const STORAGE_KEY = 'k2camerawidget.config';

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

toggle.addEventListener('change', () => {
  if (toggle.checked) start(); else stop();
});

function start() {
  if (!config.host) {
    settingsPanel.hidden = false;
    setStatus('error', 'set the printer IP first');
    window.k2bridge?.viewerState('error', 'set the printer IP via widget settings');
    toggle.checked = false;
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
  if (!config.host) return;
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

// API used by the Plasma widget over QWebChannel (absent in standalone mode)
window.k2 = {
  setConfig: next => applyConfig(next, { persist: false }),
  connect: () => { if (config.host) { client.host = config.host; client.mode = config.mode; client.connect(); } },
  disconnect: () => client.disconnect(),
  getStatus: () => client.getStatus(),
};

async function initBridge() {
  if (typeof QWebChannel === 'undefined' || !window.qt || !window.qt.webChannelTransport) return;
  await new Promise(resolve => {
    new QWebChannel(window.qt.webChannelTransport, channel => {
      const bridge = channel.objects.k2bridge;
      if (!bridge) return resolve();
      bridge.toggleRequested.connect(on => { if (on) window.k2.connect(); else window.k2.disconnect(); });
      bridge.configChanged.connect(next => {
        const oldHost = config.host;
        applyConfig(next, { persist: false });
        if (oldHost !== config.host && client.state !== 'idle') window.k2.connect();
      });
      bridge.viewerReady();
      resolve();
    });
  });
}

initBridge().then(() => {
  syncForm();
  logLine('viewer ready');
  if (config.host && new URLSearchParams(location.search).get('autoconnect') === '1') start();
});
