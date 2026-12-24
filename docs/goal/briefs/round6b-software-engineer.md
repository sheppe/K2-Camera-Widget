# Coding brief — software-engineer — Round 6b: config push broken by QML id scoping

Repo: /home/sheppe/projects/K2-Camera-Widget   Branch: main   Commit: 3e48b14 (HEAD)

## Bug (flagged by researcher; confirm it before fixing)

In `src/plasmoid/contents/ui/main.qml`:
- The ROOT-level `function pushConfig()` (around lines 30–33) references `webView` — an id declared INSIDE the `fullRepresentation` inline component (around line 112, `WebEngineView { id: webView ... }`).
- QML component scoping: ids declared inside an inline component (`fullRepresentation: Item { ... }`) are not visible from the outer `PlasmoidItem`.
- The root-level `Connections` (around lines 352–355: `function onPrinterIpChanged() { root.pushConfig() }` etc.) therefore call a function that throws `ReferenceError: webView is not defined` on every config change.
- User-facing consequence: saving the IP in the new "Set IP…" overlay sets `plasmoid.configuration.printerIp` → `onPrinterIpChanged` → `root.pushConfig()` → ReferenceError → the viewer's JS never receives the new host (`window.k2.setConfig(...)` never runs) → JS keeps `config.host = ''` → flipping the Camera switch shows the error "Set printer IP: click Set IP…" even though the IP was saved. The bug has been latent since the runJavaScript bridge landed; it was never exercised because the Configure dialog was broken.
- Note the initial push on page load (inside `onLoadingChanged`, within the component scope) works fine — only the config-CHANGE path is broken.

## Task

1. Confirm the scope issue (you may reproduce the ReferenceError in an offscreen qml6 harness OUTSIDE the repo: e.g. an outer Item with an inline component child whose inner id is referenced from an outer function → expect ReferenceError; then show the fixed shape works: function defined inside the component, outer call via the component's id succeeds).
2. Fix `main.qml` minimally:
   - Move `pushConfig()` into the `fullRepresentation` item scope (it already has `id: widgetView` — define the function on it so it can see `webView`), delete the root-level `pushConfig()`.
   - Root `Connections` handlers call `widgetView.pushConfig()` instead of `root.pushConfig()`.
   - Keep the payload identical (`JSON.stringify(currentConfig())`, the `webView.loading` guard, the `window.k2 && window.k2.setConfig(...)` call).
   - Audit for any OTHER root-scope references to ids declared inside the component (check `statusDetail`, `toggleSwitch`, `setupField`, etc. — make sure every reference sits in a scope that can see the id).
3. Gates: `qmllint src/plasmoid/contents/ui/main.qml` exit 0 (quote output).
4. Commit ONLY `src/plasmoid/contents/ui/main.qml` with message: `fix: move config push into fullRepresentation scope (QML id scoping)`. Do not `git add -A`. Remove any scratch harness dir you created.

## Owned paths

- `src/plasmoid/contents/ui/main.qml` only. Do not touch the viewer, config pages, specs, tests, scripts.

## Report

`STATUS: DONE|PARTIAL|BLOCKED`, `SUMMARY`, `FILES` (line ranges), `EVIDENCE` (qmllint output; pre-fix ReferenceError reproduction and post-fix working shape from your harness), `QUESTIONS`, `NEXT`, commit hash.

## Standing orders (non-negotiable)

**Produce well-written, robust, and SECURE code.**
- Well-written: idiomatic, consistent with the file; names say what things are; no dead code; comments explain why.
- Robust: no silent failure — every config change must reach the viewer; preserve guards.
- SECURE: no secrets, no injection into the JS strings beyond the already-serialized JSON.

**Iterate on the code.** First version is a draft: review your own diff as a hostile reviewer, fix weaknesses, re-run gates, review again. Report what changed.

Do not restart plasmashell, do not open windows on the owner's desktop, do not pkill; offscreen `QT_QPA_PLATFORM=offscreen` qml6 harness only.
