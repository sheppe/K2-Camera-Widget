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
