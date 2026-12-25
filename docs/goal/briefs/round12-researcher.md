# Research brief — researcher — Round 12: Which OTHER printers work with K2 Camera Widget?

Repo: /home/sheppe/projects/K2-Camera-Widget · branch main · read `docs/protocol.md`,
`docs/compat-matrix.md` first (do not edit them; your report is a new file).

## The owner's question

"Are there any other printers that would work with this widget?"

The owner wants to know: beyond the confirmed K2 family, **which printers (Creality or other
brands/rebrands) expose the same local WebRTC camera stack and would actually work with the
existing widget** — and what is only rumored.

## What the widget depends on (known facts — verify in docs/protocol.md)

- Local camera protocol: WebRTC/H.264 only; signalling is a non-standard HTTP exchange
  (base64-encoded JSON wrapping SDP offer/answer) at `/call/webrtc_local`.
- **Auto mode**: probes `http://<ip>/info` (`model`, `version`, `videoPort`, `wssPort`), reads
  `videoInfo.videoEncryption` over `ws://<ip>:9999`, requests a temporary video token, then signals
  `http://<ip>/call/webrtc_local` (token in JSON) with fallback
  `https://<ip>:<videoPort|443>/call/webrtc_local`; falls back to the legacy endpoint
  `POST http://<ip>:8000/call/webrtc_local` when no token session is available.
- **Token** / **Legacy** modes force those paths.
- Confirmed live: K2, K2 Plus, K2 Pro (protocol-wise; owner-validated on K2 Pro F012 fw 1.0.0,
  1280×720). Leads already noted in docs/protocol.md: **K1C** ("same quirk family", go2rtc #2024),
  **Sparkx i7** (K2-based rebrand, mobileraker #452), **K2 SE** (unconfirmed).

## Research tasks

1. **Mine the known leads** (read the existing source links in docs/protocol.md — go2rtc issues
   1600 / 2024 / 2670 + `#format=creality` README, ha_creality_ws #144, kkazakov plugin,
   skilly00/K2-Camera-Fix, sw3defy helper wiki, farmchestra, mobileraker #452, Creality forum
   threads) and follow any newer issues/comments/forks they point at.
2. **Survey the wider Creality lineup (2024–2026)** and any rebrands/ODM twins: K1 / K1 Max /
   K1 SE / K1C / K1C Pro?, K2 / K2 Plus / K2 Pro / K2 SE?, Ender-3 V3 / V3 KE / V3 Plus / V3 SE,
   Ender-5 Max, Hi / Hi Combo, CR-10 SE, Sermoon, any 2025–2026 releases; Sparkx i7 and other
   K2-based rebrands; and **any non-Creality printer** whose local camera API is the same
   (search go2rtc `format=creality`, Home Assistant creality_ws, Obico/Klipper/Moonraker
   integrations, GitHub code search, forums).
3. For **each candidate** pin down: does the model even have a built-in camera/service (vs no
   camera or an add-on camera), protocol family (token-era vs legacy; ports 8000/80/443; ws 9999),
   firmware versions in evidence, and whether the widget's **Auto / Token / Legacy** flows would
   work unchanged, would need a tweak, or are unknown. Rank the verdict:
   `confirmed protocol` / `likely works` / `needs adaptation` / `no camera` / `unknown`.
4. **How an owner can test safely** (short procedure: `curl http://<ip>/info`,
   what to look for, trying Auto then Token/Legacy) and what evidence to post in a GitHub issue.
5. **Say what you could NOT confirm** — do not stretch vendor marketing ("AI camera" add-ons ≠
   built-in WebRTC stack).

## Deliverable

Create **`docs/research/other-printers.md`** (only this file; commit:
`docs: research — other printers on the Creality WebRTC camera stack`):

- Executive answer (2–4 sentences, direct)
- Model table: model | built-in camera? | protocol verdict | evidence (link) | widget flow & notes
- Family/protocol analysis (why the same stack spans models; token-era vs legacy generations)
- Recommended next step for the widget (e.g., any candidate worth adding to compat matrix, any
  code adaptation worth filing)
- Sources (URLs + access date) and an explicit "not confirmed / insufficient evidence" list

## Rules

- Public doc: **no personal data** — example IPs only like `192.168.1.50`; no `/home/...` paths,
  no internal team references.
- Distinguish hard evidence from inference; quote dates/firmware; prefer primary sources
  (GitHub issues/PRs/code, official product pages) and say how strong each is.
- Do NOT modify source, specs, compat-matrix, protocol.md, README, or other files. Do not push.
- Commit with explicit `git add docs/research/other-printers.md`.
- Finish with STATUS / SUMMARY / FILES / EVIDENCE / OPEN QUESTIONS / NEXT.
