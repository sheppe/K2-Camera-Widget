# Current state / handoff — 2026-12-23 (end of session)

Where things stand, for whoever picks this up next. Read `TEAM_LOG.md` for the full history.

## Working now
- Widget installs, appears on desktop, resizes/snaps; video pipeline live-verified end to end
  (connect → 1280x720, ~125–160 KB/s, frame age 13–79 ms, zero reconnects).
- QML switch ↔ viewer bridge (runJavaScript + 1 s poll) works; status bar states + hints work.
- Right-click on the widget opens **K2 Camera Widget Settings** (WebEngine context menu
  suppressed, `plasmoid.internalAction("configure")` triggered). Confirmed by owner.

## BLOCKING: Configure dialog "General" page is blank (owner-verified, still broken)
Owner tested after `systemctl --user restart plasma-plasmashell` (pid 238071, 15:51:46):
right-click → dialog opens · General page **blank**.
Owner: "if I go to any of the other tabs on the settings menu and go back to the one that
we're trying to set, that doesn't refresh and so it just keeps showing the same thing as if
I hadn't changed the tab."

### Evidence (plasmashell journal, 15:52:07–15:52:23, pid 238071)
```
15:52:07  ConfigurationShortcuts.qml / AboutPlugin.qml: "Created graphical object was not
          placed in the graphics scene."            ← stock KCM pages instantiate
15:52:08  PageRow.qml:506  TypeError: Passing incompatible arguments to C++ functions …
          stack: replace@PageRow:506 ← pushReplace@AppletConfiguration.qml:113 ← open:146
15:52:12  PageRow.qml:1009 TypeError … stack: initAndInsertPage:1009 ← insertPage_unchecked:954
          ← push:241 ← pushReplace:111 ← open:146 ← onCompleted:211
15:52:17, :23  same 1009 TypeError on tab re-opens
```
Interpretation: `PageRow.initPage()` returns a non-Item (null or the URL object), so
`columnView.insertItem(position, page)` throws. **No** "Error while loading page: …" and
**no** configGeneral.qml compile-error line appears in the journal — so `Qt.createComponent`
either succeeds (then `createObject` → null?) or `getPageComponent` returns undefined and
`initPage` falls into the "copy properties to the page" else-branch returning the URL object.
Never reached: successful mount of our page.

### What was already tried (both in installed build, f2f7d64)
1. configGeneral.qml rewrapped: `KCM.SimpleKCM { Kirigami.FormLayout { … } }`,
   `import org.kde.kcmutils as KCM`, `QQC2.*` controls. qmllint OK; PageRow harness push of
   the page BY ABSOLUTE file URL works (`SimpleKCM_QMLTYPE…`, depth 1).
2. config.qml: `source: Qt.resolvedUrl("configGeneral.qml")` → resolves to
   `file:///home/sheppe/.local/share/plasma/plasmoids/com.github.k2camerawidget/contents/config/configGeneral.qml`
   (verified in qml6 harness prints absolute file:// URL).
3. Earlier round: plain Kirigami.FormLayout page + relative source → identical failure chain.

Installed files == source (diff-verified); widget upgraded via kpackagetool6.

### Repro / test loop for next session
```
kpackagetool6 --type Plasma/Applet --upgrade src/plasmoid
systemctl --user restart plasma-plasmashell     # owner does this; keeps layout + config
journalctl --user _COMM=plasmashell --since "5 min ago" --no-pager | grep -iE "configGeneral|PageRow|TypeError|loading page"
```
Owner opens dialog: right-click widget (opens Configure directly now).

### Next hypotheses (untested)
1. **Get the actual value of `item.source` inside the dialog.** Add `console.log` in
   config.qml via a wrapper? config.qml is loaded in plasmashell context — can add
   `Component.onCompleted: console.log("K2CFG", Qt.resolvedUrl("configGeneral.qml"), ...)` to
   config.qml to see what our file produces at runtime (journal). To see what the DIALOG sees,
   only source at runtime is `root.currentSource` — could temporarily set via config ui? Not
   directly loggable from our files; consider patching AppletConfiguration behavior indirectly:
   compare `configure` working for stock pages (ConfigurationShortcuts uses
   `source: Qt.resolvedUrl("ConfigurationShortcuts.qml")` inside the shell's own dir, so
   relative-vs-absolute is already handled there).
2. **Try the leading alternative API: `configUiModule` + `configUiComponent`** on ConfigCategory
   (AppletConfiguration.open() line 122: `Qt.createComponent(item.configUiModule, item.configUiComponent)`
   then pushReplace(component, props)). qmltypes has both properties. This is the Plasma 6.x
   "KCM-style" config UI path (used by stock pages in other plasmoids). Needs the page exposed
   as a QML module singleton component (e.g. install a QML module via KPackage? investigate).
3. Simplest fallback if the dialog stays broken on this Plasma build: **drop the dialog for
   IP config in the widget** — expose host/mode fields in the widget QML itself (or keep the
   HTML Settings panel visible in embedded mode via a small gear button opening it). Owner's
   primary need: set printer IP.  All plumbing (setConfig → viewer, getStatus poll) already
   works; adding a simple in-widget "set IP" field bypasses the KCM dialog entirely.
   (Ask owner before changing UX — UX round 3 report mandated dialog-only config, but a
   broken dialog beats that rule: "working beats correct".)
4. Check `Qt.resolvedUrl()` in AppletConfiguration.open(): if it's evaluated in the shell's
   own context (it is), then `item.source` relative forms resolve against
   /usr/share/plasma/shells/org.kde.plasma.desktop/contents/configuration/ — our absolute
   URL should bypass that; but the TypeError is same as before our change ⇒ item.source is
   probably NOT the变量 that changed.  Consider that the dialog never even receives our
   configModel item (maybe `configDialog.configModel` comes from plasmashell's
   ConfigView C++ built from config.qml at applet-load; old source might be cached).
   To verify: temporarily rename pizza、…… in config.qml name → check sidebar label; or add
   a second category "Test2" to see if it appears; also add console.log in config.qml.
5. Investigate `replace@PageRow:506` path: read PageRow.qml lines ~470-515 (`function replace`)
   — it likely calls insertPage_unchecked without verifyPages → same null-page TypeError.
   The persistent "tab not refreshing" symptom is probably just these failing pushes: the
   stack still holds the previous (broken/blank) page.

## Key environment facts (reproduce locally)
- Printer: 192.168.86.58, K2 Pro (model F012), fw 1.0.0 — ws://:9999 (telemetry/token),
  http://:8000/call/webrtc_local (WebRTC, H.264, answer needs trailing CRLF & TCP candidates dropped).
- Plasma 6.8.4 (plasma-workspace), Qt 6.12 / qt6-webengine 6.140, Kirigami; no plasma-sdk
  (no plasmoidviewer). plasmashell applet config dialog = AppletConfiguration.qml (read above).
- Dev servers (started by coordinator earlier; kill before shutdown): python http.server 8123
  (src/viewer dev page), 8124 (scratch). Restart with `python3 -m http.server 8123 -d src/viewer`.
- Harness test files: `~/.hermes/cache/scratch/{webtest4,webtest5,qml6,push_new,qml}.qml`, run with
  `QT_FORCE_STDERR_LOGGING=1 QT_QPA_PLATFORM=offscreen QTWEBENGINE_CHROMIUM_FLAGS="--disable-gpu --no-sandbox" qml6 <file>`.
- Tests: `/usr/bin/node --test tests/` → 19/19. qmllint OK on all QML.
- Latest compose: commits on main — f2f7d64 (KCM config page + right-click Configure) after 738c3f4 (UX round 3), 1723bfb (runJavaScript bridge), 498effc, e3a6ab0, 4eca622.

## Open threads
- UX round-3 report applied fully (F-01..F-08). UX round-5 review = this same round's fixes;
  no new UX review pending.
- v0.1.0 tag/release not cut yet.
- Owner gate items from earlier rounds (mode matrix, soak, stall drills) — postponed while
  config dialog is being fixed.

## Session 2 (resumed after shutdown) — in-widget IP entry shipped as the unblock
- Widget was NOT on the desktop (`appletsrc` has no k2 applet entry) — owner had removed it.
- Real dialog diagnosis deepened: `AppletConfiguration.qml` root is a plain `Rectangle`; rows push
  pages into the SHELL-provided `app.pageStack` (`app` is a context property = shell ApplicationItem).
  Every General open still throws `PageRow.qml:1009/506 TypeError` (null page from initPage) for
  plain-FormLayout, KCM.SimpleKCM, relative AND absolute (`Qt.resolvedUrl`) sources alike; owner
  also reports stock tabs don't refresh — i.e. the dialog stack is broken in this session, not our page.
  Journal shows none of bug 513732's "ApplicationItem unavailable / component versioning" chain,
  and ~/.cache/qmlcache does not exist — different mechanism. Config reset (bug 513732 workaround,
  backup appletsrc+plasmashellrc first) remains an UNTRIED option needing owner consent.
- **Shipped (working path independent of the dialog):** first-run in-widget IP entry —
  `main.qml`: status-bar `ToolButton "Set IP…"` (visible only while `printerIp` empty) opens a
  `QQC2.Dialog` with IP `TextField` + validator; OK writes `plasmoid.configuration.printerIp` +
  `writeConfig()` (KConfig; triggers onPrinterIpChanged → pushConfig → viewer setConfig).
  Hints updated: bar shows "Set printer IP to start" (F-03 text), viewer embedded error
  "Set printer IP: click Set IP…". Specs 03+05 spliced; qmllint OK; tests 19/19; installed==source.
- NEXT for owner: add K2 Camera Widget to desktop → use "Set IP…" button (no dialog needed).
- NEXT for dev: (a) verify owner's run; (b) optional: ask owner about config-reset workaround for
  the plasma dialog (backup first); (c) file findings on bugs.kde.org or check if 6.8.5 fixed it;
  (d) README: document the in-widget first-run field; (e) cut v0.1.0 after live confirmation.

## Session 3 — Round 6 closed (team: researcher + software-engineer)
- **Researcher memo** `docs/research/plasmoid-dialog.md`: root-child QQC2.Dialog is a silent no-op when its parentItem has no window (`QQuickPopup::setVisible` early return; panel applets never parent the PlasmoidItem root). Desktop containment DOES parent the root; harness shows root-child dialog opens there → owner's desktop no-show formally unresolved (click not firing? panel? 6.8 desktop specifics). Verdict: overlay is robust everywhere.
- **3e48b14 (engineer): Set IP overlay** inside fullRepresentation: FocusScope scrim+card, validated field, inline empty-error, Enter=save, Esc=cancel (root Keys handler), save writes KConfig+writeConfig. Harness-passed; qmllint OK.
- **cbad03c (engineer, round 6b): QML id-scoping fix** — root-level pushConfig() referenced webView (id inside fullRepresentation component) → ReferenceError on every KConfig change (viewer never got updated host). Fix: pushConfig + Connections moved into fullRepresentation (widgetView scope). Pre/post harness verified (runJavaScript setConfig fires on config change). qmllint OK.
- Specs: 05 spliced twice (3e48b14, cbad03c). Installed==source (main.qml + viewer.html). Commits: 3e48b14, f102d6b, 1635b54, 9fc70d5, cbad03c, c6aeed8.
- **OWNER TEST PENDING:** restart plasmashell (or re-add widget) → Set IP… button → overlay card → 192.168.86.58 → Save → hint clears → Camera switch → Live.
- Still open: Plasma applet-settings dialog broken session-wide (workaround/reset untouched); v0.1.0 tag; mode matrix/soak.
