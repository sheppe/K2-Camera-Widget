// SPDX-FileCopyrightText: 2026 K2 Camera Widget contributors
// SPDX-License-Identifier: GPL-2.0-or-later

// Helpers for the printer's port-9999 control/telemetry channel.
import { formatHost } from './signalling.mjs';

export function parseFeatures(payload) {
  try {
    const message = typeof payload === 'string' ? JSON.parse(payload) : payload;
    return Array.isArray(message && message.features) ? message.features : [];
  } catch {
    return [];
  }
}

export function extractVideoToken(payload) {
  try {
    const message = typeof payload === 'string' ? JSON.parse(payload) : payload;
    if (message && typeof message.videoToken === 'string') return message.videoToken.trim();
  } catch {
    // not the token message
  }
  return '';
}

// Opens the port-9999 control channel, requests a temporary video token,
// and resolves with { token, features, videoPort }. The socket is CLOSED
// before resolving — the caller owns its own WebRTC session.
export function requestVideoToken(host, timeoutMs = 7000) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://${formatHost(host)}:9999`);
    let settled = false;
    const features = [];
    let videoPort = 0;

    const fail = error => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { ws.close(); } catch { /* already closed */ }
      reject(error);
    };

    const timer = setTimeout(
      () => fail(new Error('camera: no video token from printer (timeout)')),
      timeoutMs
    );

    ws.addEventListener('open', () => {
      ws.send(JSON.stringify({ method: 'get', params: { getToken: 1 } }));
    });

    ws.addEventListener('message', event => {
      if (typeof event.data !== 'string' || event.data === 'ok') return;
      const parsedFeatures = parseFeatures(event.data);
      if (parsedFeatures.length) features.push(...parsedFeatures);
      try {
        const message = JSON.parse(event.data);
        if (Number(message.videoPort) > 0) videoPort = Number(message.videoPort);
      } catch { /* not JSON telemetry */ }
      const token = extractVideoToken(event.data);
      if (token && !settled) {
        settled = true;
        clearTimeout(timer);
        try { ws.close(); } catch { /* already closed */ }
        resolve({ token, features, videoPort });
      }
    });

    ws.addEventListener('error', () => fail(new Error(`camera: cannot reach ${host}:9999`)));
    ws.addEventListener('close', () => {
      if (!settled) fail(new Error('camera: printer closed the control channel'));
    });
  });
}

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
