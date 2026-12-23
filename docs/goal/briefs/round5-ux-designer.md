# Coding brief — ux-designer — Round 5: interaction review after first real use

Repo: /home/sheppe/projects/K2-Camera-Widget   Branch: main

Goal: The K2 Camera Widget now works live on a real KDE Plasma 6.8 desktop against a real K2 Pro printer. The owner used it and gave blunt feedback. You review the interaction design and produce concrete, line-referenced fixes. You produce zero code — a findings document only.

## What the owner reported (real use, verbatim substance)

1. "The on/off switch does nothing. I had to click the reconnect button to see the live feed. Once connected, the on/off switch still has no effect." — (root cause was a dead QML↔JS bridge, since FIXED: the bridge is now `runJavaScript` + 1 s status polling; the QML switch now drives setSwitch(true/false) and polling reflects state).
2. "In edit mode the settings button doesn't open up anything to do with the IP address or anything — it's a widget settings thing that doesn't seem to reflect what we've got." — The owner had configured the IP through the viewer's own HTML Settings panel (localStorage) while the widget's Plasma Configure dialog reads KConfig — two settings surfaces with different values. Post-fix: in the widget, settings live in the Configure dialog only (KConfig); the HTML Settings panel is hidden when embedded and remains for standalone browser use.
3. "There are still ugly buttons showing up in the widget at all times." — The HTML chrome (Settings / Debug / Reconnect buttons + "Camera" checkbox + raw status line) was visible inside the widget because the `embedded` class never got applied (same dead bridge). Post-fix: `body.embedded` CSS hides `.controls`, `#status`, `#settingsPanel`, `#debug`; the widget shows only video + QML switch (top-right, on a scrim) + QML status bar (bottom).
4. Screenshot 1 (edit mode, off state): widget rectangle with edit handles; inside it the full HTML chrome visible ("Settings / Debug / Reconnect" pill row and a "Camera" checkbox top-right, a raw "off" status bottom-left), Plasma's edit-mode toolbar with the wrench "Configure K2 Camera Widget…" action overlapping the top-right corner, a remove (X) button on the right edge.
5. Screenshot 2 (live, off-status bug state): live camera view (printer interior 3D printer), HTML pill controls still visible on top of the video, bottom-left raw "off" status line while video plays (state was not reaching the QML side).

## Files to review (current state)

- `src/plasmoid/contents/ui/main.qml` — QML shell: WebEngineView; QML `Switch` labeled "Camera" (top-right, on a translucent pill); QML status bar (bottom, `stateLabel()`/`stateColor()` maps for idle/connecting/live/stalled/reconnecting/offline/error); polling + runJavaScript calls; empty-config error path lives in the viewer (`start()` shows "Set the printer IP in Configure (right-click the widget)").
- `src/plasmoid/contents/config/configGeneral.qml` — the Configure dialog page: Printer IP (with validator + helper), Connection mode (Auto/Legacy/Token + helper), Auto-reconnect checkbox, Video fit.
- `src/viewer/viewer.html` + `src/viewer/app.mjs` — the page: standalone chrome (controls row, settings panel, debug drawer, status line, placeholder "Camera off"), `body.embedded` CSS, STATE_TEXT, friendlyDetail, placeholder logic, `window.k2` API (setConfig/setSwitch/getStatus/connect/disconnect).
- `src/viewer/client.mjs` — states: idle, connecting, live, stalled, reconnecting, offline, error; detail strings.
- Context: `docs/PLAN.md` (R1–R8 reliability contract), `docs/goal/verification/ux-round2.md` (prior round: F-07 established "QML owns switch/status/Configure in the widget; HTML chrome is standalone-only").

## What to decide and specify

1. **The widget's resting and active surfaces**: with embedded chrome hidden, is `Switch "Camera"` + bottom status bar + video the right minimal set? Label right? Placement? Should the switch be labeled with the state instead of a Switch text? Is the scrim OK?
2. **Status bar copy for each state** (`stateLabel` + what `detail` should be in the widget): idle ("Off"), connecting, live (should it show bytes/age? the HTML line does; the QML bar only shows state + detail from `getStatus().detail` — decide if live needs a metric or just "Live"), stalled, reconnecting, offline, error. Also: should the bar hide when idle? What should the first-run (no IP configured) experience show in the widget — currently: switch flips ON, `start()` errors, status detail "Set the printer IP in Configure (right-click the widget)", switch reverts OFF (polling) — is that acceptable guidance? Alternative proposals concrete + minimal.
3. **Configure dialog**: field order, labels, helper texts, whether "Auto-reconnect" default/checkbox wording is clear, whether "Video fit" belongs there or should go away, any missing item (e.g. "Reconnect now"? "Camera on when widget loads"?). Keep to what the code supports: printerIp, autoMode, autoReconnect, videoFit.
4. **Embedded vs standalone split**: confirm the embedded CSS hides the right set; anything else that leaks into the widget (e.g. `#placeholder` "Camera off" — is it OK inside the widget when idle, or should the widget hide it because the QML status bar already says Off?); README/HTML text mentions "widget" wording that only makes sense embedded.
5. **First-run in the widget**: user adds widget → no IP → switch ON → error hint. Is there a better zero-extra-code affordance with the existing pieces (e.g. status detail wording that fits in one line, or leaving switch unchecked with the status bar showing a hint)?

## Definition of done

- `docs/goal/verification/ux-round3.md` exists with numbered findings F-01… each: priority (P1 blocking / P2 should-fix / P3 nice), file:line, the exact problem, and a **verbatim replacement** (exact QML/JS/HTML text to put in) so the software-engineer can apply without judgment. An overall verdict at the end.

## Owned paths

- `docs/goal/verification/ux-round3.md` only. Never touch `src/`, `tests/`, `scripts/`. Do NOT commit.

## Constraints

- Static review only (no GUI, no browser, no printer). Work from the files above.
- **Write the findings file EARLY** — after reading the four files once, write `docs/goal/verification/ux-round3.md` immediately with your findings, then refine it in place if you keep analyzing. Do NOT spend the whole budget exploring: previous ux session hit its iteration cap before writing.
- Max 25 tool calls. Be concrete, not atmospheric.

## Standing orders (non-negotiable)

A desktop widget is not a website: weigh always-visible surface area and glanceability over feature completeness. Every finding names a line and proposes a specific replacement. Distinguish real usability failures from taste.

## Report back

```
STATUS: DONE | PARTIAL | BLOCKED
SUMMARY: ...
FILES: ...
EVIDENCE: <file:line quotes backing each finding>
QUESTIONS: ...
NEXT: ...
```
