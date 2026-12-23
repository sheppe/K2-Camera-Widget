# UX review — Round 3: interaction review after first real use

- Reviewer: ux-designer
- Date: 2026-12-23
- Scope (files read once this round at `main` @ 4eca622): `src/plasmoid/contents/ui/main.qml`, `src/plasmoid/contents/config/configGeneral.qml`, `src/viewer/viewer.html`, `src/viewer/app.mjs`, `src/viewer/client.mjs`; context `docs/PLAN.md`, `docs/goal/verification/ux-round2.md`.
- Method: static review only — no GUI, no browser, no printer, no execution. Line numbers are for the files as read in this round.
- Build note: any edit to `src/viewer/viewer.html`, `app.mjs`, or `client.mjs` requires `./scripts/sync-viewer.sh` to refresh the packaged `src/plasmoid/contents/ui/viewer.html`. I did not run it and did not touch `src/`, `tests/`, or `scripts/`.

The four owner complaints (dead switch, two settings surfaces, ugly HTML chrome, raw "off" status over live video) are addressed by the current bridge/CSS/Configure architecture. What follows is what that fix leaves behind, found by reading the interaction paths end to end.

---

## P1 — Blocking

### F-01 — First-run no-IP error never reaches the widget: the switch flips back OFF silently
**Where:** `src/viewer/app.mjs:117-127` (`start()`), consumed at `src/viewer/app.mjs:175-178` (`getStatus()`) and `src/plasmoid/contents/ui/main.qml:94-106`.

```
117|function start() {
118|  if (!config.host) {
119|    settingsPanel.hidden = false;
120|    setStatus('error', 'Set the printer IP in Configure (right-click the widget)');
121|    toggle.checked = false;
122|    return;
123|  }
...
```
`start()` with no host only writes the hidden HTML `#status` and unchecks the hidden HTML checkbox. It never changes `client.state` or `client.detail`, so `window.k2.getStatus()` keeps returning `{state:'idle', detail:''}`. The 1 s QML poll reads that, lines 100-102 compute `toggleSwitch.checked = false`, and the status bar shows `Off` with blank detail. Net UX: user adds widget, flips the only control, the switch springs back, nothing explains why — the exact failure mode the owner called out as "switch does nothing", still present on the first-run path. The guidance string only exists in a DOM node that `body.embedded` hides (`viewer.html:33-37`).

**Replacement — replace `src/viewer/app.mjs:117-127` with:**
```js
function start() {
  if (!config.host) {
    settingsPanel.hidden = false;
    client.setState('error', document.body.classList.contains('embedded')
      ? 'Set printer IP: right-click → Configure'
      : 'Set the printer IP in Settings');
    return;
  }
  client.host = config.host;
  client.mode = config.mode;
  client.connect();
}
```
`client.setState` is public (`client.mjs:50-54`); it dispatches the existing `state` listener (`app.mjs:104-111`), which sets the HTML status, unchecks `toggle` (since `error` is not in `ACTIVE_STATES`), hides `placeholder`, and logs. Polling then returns `error` with the friendly detail to the QML bar, and the QML switch reverts OFF with a red `Error — Set printer IP: right-click → Configure` instead of silently. The `embedded` branch also stops the standalone viewer from telling browser users to right-click a widget.

---

## P2 — Should-fix

### F-02 — After the user sets the IP, the "Set printer IP" error stays; clearing the IP while live loops offline forever
**Where:** `src/viewer/app.mjs:160-171` (`window.k2.setConfig`).

```
162|    const oldHost = config.host;
163|    const oldMode = config.mode;
164|    applyConfig(next, { persist: false });
165|    const active = ACTIVE_STATES.includes(client.state);
166|    if (active && (oldHost !== config.host || oldMode !== config.mode)) {
167|      client.host = config.host;
168|      client.mode = config.mode;
169|      client.connect();
170|    }
```
With F-01, the no-IP error is a real `error` state. Configuring the IP in Configure pushes `setConfig({host:'…'})`, but `active` is false (error is not active) so nothing resets the error: the widget keeps showing `Error — Set printer IP…` after the user obeyed it. Second edge in the same block: if the user clears the IP while connecting/live/offline, `client.connect()` is called with `host: ''`, producing a permanent `offline` retry loop against an empty host instead of turning the camera off.

**Replacement — replace `src/viewer/app.mjs:160-171` with:**
```js
window.k2 = {
  setConfig: next => {
    const oldHost = config.host;
    const oldMode = config.mode;
    applyConfig(next, { persist: false });
    if (!oldHost && config.host && client.state === 'error') client.setState('idle');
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
```
Line 161 onward unchanged except the inserted reset and the empty-host branch. Result: setting an IP from the no-IP error clears to `Off` (switch OFF, ready to turn on); clearing an IP while active disconnects cleanly to `Off`.

### F-03 — First-run instruction should be visible before the user flips the switch
**Where:** `src/plasmoid/contents/ui/main.qml:94-106` (poll callback, specifically line 99).

```
98|                        root.feedState = s.state || "idle"
99|                        statusDetail.text = String(s.detail || "")
```
Even with F-01 fixed, the user has to flip the switch to be told to configure the IP. With the IP field empty the widget already knows the camera cannot start (`plasmoid.configuration.printerIp` is readable in QML). Show the one-line instruction immediately next to `Off`, so the resting state is self-explanatory and the switch is never a dead end.

**Replacement — replace `src/plasmoid/contents/ui/main.qml:94-106` with:**
```qml
                webView.runJavaScript('window.k2 ? JSON.stringify(window.k2.getStatus()) : ""', function (result) {
                    if (!result) return
                    try {
                        const s = JSON.parse(result)
                        root.feedState = s.state || "idle"
                        const unconfigured = root.feedState === "idle" &&
                            !String(plasmoid.configuration.printerIp || "").trim()
                        statusDetail.text = String(s.detail || "") ||
                            (unconfigured ? i18n("Set printer IP: right-click → Configure") : "")
                        toggleSwitch.checked = (s.state === "connecting" || s.state === "live" ||
                                                s.state === "stalled" || s.state === "reconnecting" ||
                                                s.state === "offline")
                    } catch (e) {
                        // ignore a malformed poll result
                    }
                })
```
Idle + no IP renders `Off — Set printer IP: right-click → Configure` (38 detail chars; fits at the 16 gridUnit minimum width beside the short `Off` label). Once an IP is set, the next poll clears the hint to plain `Off` — no binding broken, since the poll already writes `statusDetail.text` each second. The `||` also means an explicit state detail (e.g. F-07's `auto-reconnect is off`) always wins.

### F-04 — Embedded mode still shows the HTML placeholder "Camera off": duplicate, unlocalized state
**Where:** `src/viewer/viewer.html:33-39, 45`.

```
34|  body.embedded .controls,
35|  body.embedded #status,
36|  body.embedded #settingsPanel,
37|  body.embedded #debug { display: none !important; }
...
45|<div id="placeholder">Camera off</div>
```
When idle, the widget shows the centered HTML `Camera off` (hardcoded English, HTML palette `#9fb2bd`) *and* the QML status bar's bold `Off` (i18n, theme colors). Every other HTML string is hidden in embedded mode; this is the only one left, and it is the only unlocalized visible string in the widget. The QML bar is the declared owner of state, so the placeholder should be standalone-only.

**Replacement — replace `src/viewer/viewer.html:34-37` with:**
```css
  body.embedded .controls,
  body.embedded #status,
  body.embedded #settingsPanel,
  body.embedded #placeholder,
  body.embedded #debug { display: none !important; }
```
The standalone viewer keeps `Camera off` (it still uses `placeholder.hidden = state !== 'idle'`, `app.mjs:109`). Run `./scripts/sync-viewer.sh` after the edit.

### F-05 — Status copy overflows at minimum width, duplicates itself, and flags a transient stall as a Token problem
**Where:** `src/plasmoid/contents/ui/main.qml:40`; `src/viewer/app.mjs:78-96` (`friendlyDetail`, called by `getStatus()` at `:177` and by `setStatus` at `:107`).

```
main.qml:40        case 'offline': return i18n('Printer offline — retrying')
app.mjs:80-81  if (/failed to fetch|networkerror|load failed|timed out/i.test(text)) {
                 return 'printer not responding — check it is powered on and the IP is correct';
app.mjs:89-90  if (/no video after|no media/i.test(text)) {
                 return 'no video — check the printer, then try Connection mode = Token';
```
Three problems measured against the QML bar (`main.qml:147-162`): (1) at the 16 gridUnit minimum width the row has ~240 px for detail; `Printer offline — retrying` (bold) plus a 69-char detail elides *before* "check it is powered on and the IP is correct", cutting the only actionable part; (2) "printer offline — retrying" + "not responding" is the same statement twice; (3) the broad `/no media/` regex catches the live watchdog reasons `video frames stopped` / `no media bytes flowing` (`client.mjs:277`) and tells the user to try Token mode during an automatic stall recovery; meanwhile the negotiation details `ICE/DTLS connected; waiting for media` (`client.mjs:199`) and `negotiated; waiting for video` (`client.mjs:153`) pass through unmodified and leak protocol jargon. Result after replacement keeps every message ≤ ~42 chars, action first, and maps transient reasons to calm text.

**Replacement 1 — `src/plasmoid/contents/ui/main.qml:40`:**
```qml
        case 'offline': return i18n('Offline — retrying')
```

**Replacement 2 — replace `src/viewer/app.mjs:78-96` with:**
```js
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
```
Ordering matters: the negotiation/watchdog patterns sit above `/no media/` so transient stalls are no longer misdiagnosed; the terminal `no video after 3 attempts…` message (`client.mjs:288`) still matches the `/no video/` branch. All outputs are idempotent (safe to run through the function a second time in `getStatus()`).

---

## P3 — Nice-to-have

### F-06 — Standalone viewer uses widget-only wording in the fit option and inconsistent no-IP message
**Where:** `src/viewer/viewer.html:69`; `src/viewer/app.mjs:136`.

```
viewer.html:69   <option value="cover">Cover (fills the widget — crops edges)</option>
app.mjs:136      setStatus('error', 'Set the printer IP first');
```
The standalone browser viewer is a first-class surface (`README.md:26`); its Settings panel says "widget", and its Reconnect error differs from `start()`'s standalone wording introduced in F-01. `viewer.html:68` is fine.

**Replacements:**
- `src/viewer/viewer.html:69` →
```html
    <option value="cover">Cover (fills the view — crops edges)</option>
```
- `src/viewer/app.mjs:136` →
```js
    setStatus('error', 'Set the printer IP in Settings');
```
(Configure dialog keeps "fills the widget — crops edges": `configGeneral.qml:53` is correct because that dialog only exists in the widget.)

### F-07 — When Auto-reconnect is off, a stall drops to plain "Off" with no explanation
**Where:** `src/viewer/client.mjs:296-301`.

```
298|    if (!this.shouldReconnect()) {
299|      this.setState('idle');
300|      return;
301|    }
```
With the Auto-reconnect checkbox unchecked, a frozen feed flips the QML switch OFF and the status bar changes to bare `Off` — indistinguishable from the user having switched it off, with no hint that auto-reconnect was the cause. (User-initiated `disconnect()` takes the earlier `myAttempt !== this.attempt` return, so this branch only fires on stall/drop with the option off.)

**Replacement — replace `src/viewer/client.mjs:296-301` with:**
```js
  _scheduleReconnect(myAttempt) {
    if (myAttempt !== this.attempt) return;
    if (!this.shouldReconnect()) {
      this.setState('idle', 'auto-reconnect is off');
      return;
    }
```
Widget shows `Off — auto-reconnect is off`; standalone shows `off — auto-reconnect is off` in `#status`. Keep the default ON in `contents/config/main.xml` (already `true`).

### F-08 — Configure dialog copy: two ambiguous phrases
**Where:** `src/plasmoid/contents/config/configGeneral.qml:37, 46`.

```
37|        text: i18n("Leave on Auto detect. If the feed still stays off, try Token.")
46|        text: i18n("Recover the feed if it stalls or drops")
```
"stays off" reads as if the widget's off switch is the problem; the truth is the feed never starts. "Recover" doesn't say the behavior is automatic, while the label already says Auto-reconnect. Everything else in the dialog is good (see Decisions).

**Replacements:**
- line 37 →
```qml
        text: i18n("Auto detect works for most printers. Try Token if the feed won't start.")
```
- line 46 →
```qml
        text: i18n("Recover automatically if the feed stalls or drops")
```

---

## Decisions on the five questions (no code change)

### 1. Resting and active surfaces
The minimal set — video, top-right `Camera` switch on its scrim pill, bottom status bar — is right. Do **not** relabel the switch with state text: the switch names the control ("Camera"), the bar names the state; swapping the switch label (`Connecting…`, `Error`) changes the pill width every state change and duplicates the bar. Keep position top-right and the 0.8 `Kirigami.Theme.backgroundColor` pill (`main.qml:110-130`); it backs the switch over bright video, does not overlap anything interactive, and stays reachable when idle. Keep `Accessible.name` / `Accessible.description` / `StrongFocus` as-is. `stateColor` using green for `live`, red for `offline`/`error`, `neutralTextColor` for `connecting`/`stalled`/`reconnecting` is the correct theme-token-only mapping (there is no warning token in Kirigami; no hardcoded amber).

### 2. Status bar copy per state
After F-03/F-05/F-07, the widget bar shows (label bold+colored, detail small, elided):

| state | label | detail (typical) |
|---|---|---|
| idle | `Off` | empty; or `Set printer IP: right-click → Configure` while IP is empty (F-03) |
| connecting | `Connecting…` | empty, then `waiting for video` |
| live | `Live` | **empty — no metrics** |
| stalled | `Stalled — recovering` | `feed frozen` / `video frames stopped` |
| reconnecting | `Reconnecting…` | empty, or `connection dropped` |
| offline | `Offline — retrying` | `check printer power and IP` |
| error | `Error` | actionable detail from `friendlyDetail` |

- **Live metrics:** keep them out of the widget. `bytesRate`/`lastFrameAge`/`reconnects` recompute every second; the text would churn and jitter for diagnostic data the user cannot act on. The standalone HTML `#status` keeps its 2 s metric line (`app.mjs:151-157`) and Debug log. The hidden DOM update in embedded mode is harmless; not worth gating.
- **Should the bar hide when idle?** No. Always-visible bar = stable layout, no jump when the feed starts, and it is where the F-03 first-run hint lives. The duplicate idle text is solved on the HTML side by F-04 (hide `#placeholder` when embedded), leaving the QML `Off` as the single localized idle label.

### 3. Configure dialog
Field order `Printer IP address → Connection mode → Auto-reconnect → Video fit` is correct: connectivity essentials first, behavior preference next, cosmetic last. Keep all four fields:
- **Video fit stays** — real value when the 16:9 camera sits in a widget resized to other aspect ratios, and it applies live via `setConfig` → `syncForm`/`objectFit`.
- **Auto-reconnect** is clear and default ON (`main.xml`); F-08 only tightens the wording.
- **No new options** (no "Reconnect now", no "Camera on when widget loads"): both need new config keys/triggers. OFF→ON on the switch is already a clean reconnect with a fresh token, changing host/mode while active reconnects (`setConfig`), and on-at-load would contradict the privacy/bandwidth-friendly default of starting OFF. The IP helper ("LAN address only — no http:// and no port."), validator, mode options, and video-fit option labels are accurate; keep them.

### 4. Embedded vs standalone split
After F-04 the embedded CSS (`viewer.html:34-37`) hides exactly `.controls`, `#status`, `#settingsPanel`, `#placeholder`, `#debug`, leaving only `<video>`; all widget-visible state and actions are QML (switch, status bar, Configure). The standalone viewer keeps its full chrome, settings panel, Debug, and Reconnect. "Widget" wording in the standalone fit option is fixed by F-06; `README.md` line 20 ("The widget embeds…") describes the project, not the viewer UI, so no README change is needed.

### 5. First-run flow (add widget → no IP)
After F-01/F-02/F-03 the widget's resting state is: `Off — Set printer IP: right-click → Configure`, switch OFF, black video area. The user goes straight to Configure without touching the switch. If they flip the switch anyway, the state briefly becomes `Error — Set printer IP: right-click → Configure` (red), the switch returns OFF within the 1 s poll, and the same instruction stays on screen. Once the IP is saved, F-02 clears the error and the hint disappears to plain `Off`; the next switch ON connects. No extra state, config key, or dialog is needed.

---

## Overall verdict

**SHIP once F-01 through F-05 are applied** (F-01 is the blocking first-run dead end; F-02–F-05 are small, mechanical copy/CSS/JS changes that complete the single-surface design from round 2). F-06–F-08 are optional polish. After F-01..F-05, the widget has: one switch, one status bar that always explains the current state in one line, one settings dialog, zero HTML chrome, and a first-run path that cannot dead-end. No files outside this report were modified; no commit made.
