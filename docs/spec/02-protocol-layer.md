# Phase 02 — Protocol layer (pure functions + unit tests)

**Context:** You are implementing the K2 Camera Widget. Repo root: `~/projects/K2-Camera-Widget`. Phases 01 is done (git repo exists). This phase creates the protocol layer: two ES modules and their Node unit tests. All functions here are pure (no DOM, no fetch) except `requestVideoToken`, which uses WebSocket. The code below is complete — type it exactly.

## Dependencies

- Node.js ≥ 20. Check: `node --version`. If missing: `sudo pacman -S --needed nodejs`.

## Files to create

### File 1: `src/viewer/signalling.mjs`

```js
// SPDX-FileCopyrightText: 2026 K2 Camera Widget contributors
// SPDX-License-Identifier: GPL-2.0-or-later

// Pure protocol helpers for Creality K2 camera WebRTC signalling.
// No DOM, no fetch — usable from Node (tests) and browsers.

const TEST_NET_ADDRESS = '192.0.2.1'; // reserved TEST-NET-1, non-routable

export function formatHost(host) {
  return host.includes(':') ? `[${host}]` : host;
}

export function encodeOffer(sdp, extra = {}) {
  return btoa(JSON.stringify({ type: 'offer', sdp, ...extra }));
}

export function decodeAnswer(body) {
  const raw = String(body).trim();
  if (!raw) throw new Error('camera: empty signalling response');
  let parsed;
  try {
    parsed = JSON.parse(atob(raw));
  } catch (error) {
    throw new Error(`camera: invalid base64/JSON answer: ${error.message}`);
  }
  if (!parsed || typeof parsed.sdp !== 'string' || !parsed.sdp.trim()) {
    throw new Error('camera: answer has no sdp field');
  }
  // Chromium rejects an SDP whose final line is not newline-terminated
  // ("Invalid SDP line") — normalize to exactly one trailing CRLF.
  const sdp = parsed.sdp.replace(/\s+$/, '') + '\r\n';
  return { type: parsed.type || 'answer', sdp };
}

export function buildSignallingUrls(host, features, videoPort) {
  const formatted = formatHost(host);
  const encrypted = Array.isArray(features) && features.includes('videoInfo.videoEncryption');
  if (!encrypted) {
    return [`http://${formatted}:8000/call/webrtc_local`];
  }
  const port = Number(videoPort) > 0 ? Number(videoPort) : 443;
  return [
    `http://${formatted}/call/webrtc_local`,
    `https://${formatted}:${port}/call/webrtc_local`,
  ];
}

// The printer's webrtc_local service expects an offer shaped like the one
// Creality Print sends: a single dynamic (96-127) H.264 payload type, with
// the trailing shared media attributes (ICE/DTLS) preserved.
export function filterCrealitySdp(sdp) {
  try {
    const lines = sdp.split('\r\n');
    const prefix = [];
    const groups = [];
    let current = null;
    let inGroups = false;
    for (const line of lines) {
      if (!inGroups && line.startsWith('a=rtpmap:')) { inGroups = true; current = [line]; continue; }
      if (!inGroups) { prefix.push(line); continue; }
      if (line.startsWith('a=rtpmap:')) { groups.push(current); current = [line]; continue; }
      current.push(line);
    }
    if (current) groups.push(current);

    let chosen = null;
    for (const group of groups) {
      const payload = payloadFromRtpmap(group[0]);
      if (payload < 96 || payload > 127) continue;      // dynamic range only
      if (!group.some(l => /H264/i.test(l))) continue;  // H.264 only
      chosen = group;                                   // last match wins
    }
    if (!chosen) return sdp; // defensive: send the offer as-is
    const payload = payloadFromRtpmap(chosen[0]);
    const codecLines = chosen.filter(l => l.includes(`:${payload} `));
    const shared = chosen.filter(l => !l.includes(`:${payload} `));
    return [...prefix, ...codecLines, ...shared].join('\r\n');
  } catch {
    return sdp;
  }
}

function payloadFromRtpmap(line) {
  // "a=rtpmap:118 H264/90000" -> 118 ; anything unparsable -> -1
  const after = line.slice('a=rtpmap:'.length);
  const space = after.indexOf(' ');
  const num = Number(space === -1 ? after : after.slice(0, space));
  return Number.isFinite(num) ? num : -1;
}

// Modern browsers obfuscate local IPs in offers as mDNS names ("*.local").
// Some Creality firmware cannot parse those; a reserved numeric address keeps
// the candidate parseable and ICE finds the real LAN route itself.
export function makeCandidatesNumeric(sdp) {
  let replacements = 0;
  const result = sdp.split('\r\n').map(line => {
    if (!line.startsWith('a=candidate:')) return line;
    const fields = line.split(' ');
    if (fields[4] && fields[4].endsWith('.local')) {
      fields[4] = TEST_NET_ADDRESS;
      replacements += 1;
    }
    return fields.join(' ');
  }).join('\r\n');
  return { sdp: result, replacements };
}

export function prepareOffer(sdp) {
  return filterCrealitySdp(makeCandidatesNumeric(sdp).sdp);
}

// Drop ICE-TCP candidates from the printer answer. Chromium does not
// implement passive TCP ICE; the UDP host candidate is all the widget
// needs on a LAN. The returned SDP keeps exactly one trailing CRLF —
// Chromium rejects an SDP whose final line is not newline-terminated.
export function sanitizeAnswerSdp(sdp) {
  let dropped = 0;
  const lines = sdp
    .replace(/(\r\n)+$/, '')
    .split('\r\n')
    .filter(line => {
      if (!line.startsWith('a=candidate:')) return true;
      const fields = line.split(' ');
      if (fields[2] && fields[2].toUpperCase() === 'TCP') {
        dropped += 1;
        return false;
      }
      return true;
    });
  return { sdp: lines.join('\r\n') + '\r\n', dropped };
}
```

### File 2: `src/viewer/telemetry.mjs`

```js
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
```

### File 3: `tests/signalling.test.mjs`

```js
// SPDX-FileCopyrightText: 2026 K2 Camera Widget contributors
// SPDX-License-Identifier: GPL-2.0-or-later

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  encodeOffer, decodeAnswer, prepareOffer,
  makeCandidatesNumeric, filterCrealitySdp, buildSignallingUrls, sanitizeAnswerSdp,
} from '../src/viewer/signalling.mjs';
import { parseFeatures, extractVideoToken, requestVideoToken } from '../src/viewer/telemetry.mjs';

test('encodeOffer produces base64 JSON with type offer', () => {
  const body = encodeOffer('v=0\r\n');
  const parsed = JSON.parse(atob(body));
  assert.equal(parsed.type, 'offer');
  assert.equal(parsed.sdp, 'v=0\r\n');
});

test('encodeOffer carries extra fields (token)', () => {
  const body = encodeOffer('v=0\r\n', { token: 'abc123' });
  const parsed = JSON.parse(atob(body));
  assert.equal(parsed.token, 'abc123');
});

test('decodeAnswer returns normalized answer', () => {
  const body = btoa(JSON.stringify({ sdp: 'v=0\r\na=answer' }));
  const answer = decodeAnswer(body);
  assert.equal(answer.type, 'answer');
  assert.equal(answer.sdp, 'v=0\r\na=answer\r\n');
});

test('decodeAnswer normalizes the trailing newline (Chromium requires a terminated final line)', () => {
  const noNewline = decodeAnswer(btoa(JSON.stringify({ sdp: 'v=0\r\na=candidate:1 1 UDP 1 192.168.86.58 1234 typ host' })));
  assert.ok(noNewline.sdp.endsWith('\r\n'));
  const manyNewlines = decodeAnswer(btoa(JSON.stringify({ sdp: 'v=0\r\n\r\n\r\n' })));
  assert.ok(manyNewlines.sdp.endsWith('v=0\r\n'));
  assert.ok(!manyNewlines.sdp.endsWith('\r\n\r\n'));
});

test('decodeAnswer tolerates whitespace and keeps explicit type', () => {
  const body = btoa(JSON.stringify({ type: 'answer', sdp: 'x' })) + '\n';
  assert.equal(decodeAnswer(body).type, 'answer');
});

test('decodeAnswer throws on malformed payload', () => {
  assert.throws(() => decodeAnswer('!!!not-base64!!!'), /invalid base64/);
  assert.throws(() => decodeAnswer(btoa(JSON.stringify({}))), /no sdp/);
});

test('decodeAnswer throws on empty body', () => {
  assert.throws(() => decodeAnswer(''), /empty/);
});

test('buildSignallingUrls: legacy firmware -> port 8000 only', () => {
  const urls = buildSignallingUrls('192.168.1.50', []);
  assert.deepEqual(urls, ['http://192.168.1.50:8000/call/webrtc_local']);
});

test('buildSignallingUrls: encrypted firmware -> http 80 then https videoPort', () => {
  const urls = buildSignallingUrls('192.168.1.50', ['videoInfo.videoEncryption'], 8443);
  assert.deepEqual(urls, [
    'http://192.168.1.50/call/webrtc_local',
    'https://192.168.1.50:8443/call/webrtc_local',
  ]);
});

test('buildSignallingUrls: brackets IPv6 hosts', () => {
  const urls = buildSignallingUrls('fe80::1', []);
  assert.equal(urls[0], 'http://[fe80::1]:8000/call/webrtc_local');
});

test('makeCandidatesNumeric replaces .local candidates with reserved address', () => {
  const sdp = [
    'v=0',
    'a=candidate:1 1 UDP 2122260223 aaaa.bbbb.local 54321 typ host',
    'a=candidate:2 1 UDP 2122260223 192.168.1.7 54322 typ host',
  ].join('\r\n');
  const { sdp: out, replacements } = makeCandidatesNumeric(sdp);
  assert.equal(replacements, 1);
  assert.ok(out.includes('192.0.2.1 54321 typ host'));
  assert.ok(out.includes('192.168.1.7 54322 typ host'));
});

test('filterCrealitySdp keeps only the last dynamic H.264 payload and shared attrs', () => {
  const sdp = [
    'v=0',
    'm=video 9 UDP/TLS/RTP/SAVPF 96 118',
    'a=rtpmap:96 VP8/90000',
    'a=rtcp-fb:96 nack',
    'a=rtpmap:118 H264/90000',
    'a=fmtp:118 level-asymmetry-allowed=1;packetization-mode=1',
    'a=rtcp-fb:118 nack',
    'a=ice-ufrag:sharedufrag',
    'a=fingerprint:sha-256 AA:BB',
  ].join('\r\n');
  const out = filterCrealitySdp(sdp);
  assert.ok(out.includes('a=rtpmap:118 H264/90000'));
  assert.ok(out.includes('a=ice-ufrag:sharedufrag'));
  assert.ok(!out.includes('VP8'));
  assert.ok(!out.includes('a=rtpmap:96'));
});

test('filterCrealitySdp falls back to original SDP when no dynamic H264 exists', () => {
  const sdp = ['v=0', 'm=video 9 UDP/TLS/RTP/SAVPF 96', 'a=rtpmap:96 VP8/90000'].join('\r\n');
  assert.equal(filterCrealitySdp(sdp), sdp);
});

test('sanitizeAnswerSdp drops TCP candidates (active and passive), keeps UDP', () => {
  const sdp = [
    'v=0',
    'a=candidate:1 1 UDP 2015363327 192.168.86.58 42727 typ host',
    'a=candidate:2 1 TCP 1015021823 192.168.86.58 0 typ host tcptype active',
    'a=candidate:3 1 TCP 1010827519 192.168.86.58 59261 typ host tcptype passive',
    'a=ice-ufrag:keepme',
    '',
  ].join('\r\n');
  const { sdp: out, dropped } = sanitizeAnswerSdp(sdp);
  assert.equal(dropped, 2);
  assert.ok(out.includes('a=candidate:1 1 UDP'));
  assert.ok(!out.includes('TCP'));
  assert.ok(out.includes('a=ice-ufrag:keepme'));
  assert.ok(out.endsWith('\r\n'));
});

test('sanitizeAnswerSdp always returns exactly one trailing CRLF', () => {
  const bare = ['v=0', 'a=candidate:1 1 UDP 2015363327 192.168.86.58 42727 typ host'].join('\r\n');
  const { sdp: out, dropped } = sanitizeAnswerSdp(bare);
  assert.equal(dropped, 0);
  assert.equal(out, bare + '\r\n');
});

test('parseFeatures returns array or empty', () => {
  assert.deepEqual(parseFeatures('{"features":["videoInfo.videoEncryption"]}'), ['videoInfo.videoEncryption']);
  assert.deepEqual(parseFeatures('{"features":"nope"}'), []);
  assert.deepEqual(parseFeatures('not json'), []);
  assert.deepEqual(parseFeatures({ features: ['a'] }), ['a']);
});

test('extractVideoToken reads and trims the token', () => {
  assert.equal(extractVideoToken('{"videoToken":"  tok-123 "}'), 'tok-123');
  assert.equal(extractVideoToken('{"other":1}'), '');
  assert.equal(extractVideoToken('garbage'), '');
});

test('requestVideoToken rejects when the printer is unreachable',
  { skip: typeof WebSocket === 'undefined' },
  async () => {
    await assert.rejects(() => requestVideoToken('127.0.0.1', 1500), /9999|cannot reach/);
  });

import { fetchPrinterInfo } from '../src/viewer/telemetry.mjs';

test('fetchPrinterInfo returns empty object when unreachable', async () => {
  const info = await fetchPrinterInfo('127.0.0.1', 500);
  assert.deepEqual(info, {});
});
```

## Verification

**Step 1**

```bash
cd ~/projects/K2-Camera-Widget && node --test tests/*.test.mjs
```

Expected: `# pass 15` (or nearby), `# fail 0`. If the skip guard applies, it prints `# skip 1`.

**Step 2 — Commit**

```bash
git add src/viewer tests && git commit -m "feat: protocol layer (signalling + telemetry) with unit tests"
```

## Definition of Done

- [ ] `node --test tests/*.test.mjs` reports 0 failures
- [ ] Both modules and the test file match the given contents
- [ ] Commit made with the exact message above

If anything differs from Expected: stop and report. Do not proceed.
