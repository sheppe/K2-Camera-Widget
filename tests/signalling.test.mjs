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
