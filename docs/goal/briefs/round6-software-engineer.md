# Coding brief — software-engineer — Round 6: "Set IP…" dialog must open

Repo: /home/sheppe/projects/K2-Camera-Widget   Branch: main   Commit: 4ece8c5

## The bug (owner, live)

The widget's status-bar `Set IP…` button (shown when no IP is configured) calls `setupDialog.open()` — clicking it does **nothing at all**. No dialog, no visible error. `setupDialog` is a `QQC2.Dialog` declared in `src/plasmoid/contents/ui/main.qml` as a direct child of the `PlasmoidItem` root, *after* `fullRepresentation`.

Likely direction (verify, don't trust): a `Popup`/`Dialog` resolves its window from the item scene; the `PlasmoidItem` root is not itself in a composed window (only `fullRepresentation` is reparented into the containment), so the dialog has no window to open in. The researcher is producing `docs/research/plasmoid-dialog.md` in parallel — **if that memo exists, it is authoritative for the facts it covers; read it before deciding.**

## Task

Fix `src/plasmoid/contents/ui/main.qml` so the "Set IP…" button reliably shows the IP-entry UI in the desktop widget on Plasma 6.8.4 / Qt 6.12 (Wayland, plasmashell). Requirements:

1. Clicking `Set IP…` shows a usable IP-entry surface with:
   - an IP text field (same validator as today: `/^[0-9A-Za-z.:\-\[\]]*$/`, placeholder `e.g. 192.168.1.50`),
   - a short hint label ("The printer's LAN address only — no http:// and no port."),
   - OK/Save and Cancel; Enter submits, Escape cancels,
   - focus lands in the field when it opens.
2. On save: `plasmoid.configuration.printerIp = <trimmed value>` and `plasmoid.configuration.writeConfig()` when available (same behaviour as the current `onAccepted`).
3. Robustness: do not rely on fragile window-resolution if the memo says so — a plain **in-widget overlay** (an Item inside `fullRepresentation` with a scrim, centered card, `visible` bound to a boolean, `z` above everything, `focus: true`) is the fully self-contained fallback; a correctly parented `QQC2.Dialog`/`Kirigami.Dialog` is also fine if the memo proves it opens in this stack. Pick the option with the best evidence; explain why the other was rejected.
4. Keep the rest of the widget untouched: switch, status bar, WebEngineView wiring (`runJavaScript` + poll), StatusBar layout/copy, `“Set IP…”` button visibility rule (`printerIp` empty). Keep QML theme values (Kirigami.Theme/Units, no hardcoded colours/fonts).
5. `qmllint src/plasmoid/contents/ui/main.qml` must pass. Run it and quote the result.

## Owned paths

- `src/plasmoid/contents/ui/main.qml` ONLY. Do not touch `src/viewer/*`, `docs/spec/*` (the coordinator splices specs), tests, or scripts.
- Commit with explicit path: `git add src/plasmoid/contents/ui/main.qml && git commit -m "fix: ..."` — do not `git add -A`.

## What to report

`STATUS: DONE|PARTIAL|BLOCKED`, `SUMMARY`, `FILES` (with line ranges you changed), `EVIDENCE` (commands + quoted output: qmllint), what the fix pattern is and why it will open in the real widget, any risk left, `QUESTIONS`, `NEXT`.

## Standing orders (non-negotiable)

**Produce well-written, robust, and SECURE code.**
- Well-written: idiomatic, consistent with the repo's QML style; names say what things are; no dead code; comments explain why.
- Robust: validate input (the text field already has a validator — keep it); handle empty input; clean state on cancel/close; no silent failure; a change that regresses should be noticeable in the diff.
- SECURE: treat input as hostile (validator stays), no secrets, no hardcoded paths.

**Iterate on the code.** First working version is a draft: review your own diff as a hostile reviewer, fix weaknesses, re-run qmllint, review again. Report what changed.

Do not start plasmashell GUI processes to test, do not restart the running plasmashell, do not run pkill, do not create windows on the owner's desktop. Static verification only (qmllint; you may create a throwaway qml6 harness under /tmp or `~/.hermes/cache/scratch` to sanity-check QML syntax/behaviour of an isolated pattern, run offscreen with `QT_QPA_PLATFORM=offscreen`, and delete it after).
