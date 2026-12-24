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
