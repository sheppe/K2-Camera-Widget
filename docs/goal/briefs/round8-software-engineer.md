# Coding brief — software-engineer — Round 8: IP must be editable at ANY time (fix wrong-IP lockout)

Repo: /home/sheppe/projects/K2-Camera-Widget   Branch: main   HEAD: b858d6a

## The bug (owner-reported, live — a serious miss)

The in-widget **Set IP…** button is visible ONLY while `printerIp` is empty
(`src/plasmoid/contents/ui/main.qml`, `visible: !String(plasmoid.configuration.printerIp || "").trim()`).
The only other settings path — right-click → Configure (Plasma applet-settings dialog) — is broken in the
owner's Plasma session (blank page-stack; a shell-side defect we work around). So after ANY IP is saved
(including a typo), the Set IP entry disappears and there is **no way to edit the IP again** — the user is
locked out of configuration. Owner: "fairly big miss … should not have been missed in the first place."

## Acceptance criteria (all must hold)

1. **The Set IP… button is visible/usable at all times** — no dependency on `printerIp` being empty.
   (Coordinator ruling: keep the same button in the status bar, always visible, label `Set IP…`.)
2. **Overlay prefills the current IP on open** (already true via `openSetup()` — preserve); editing
   and Save replaces the stored IP. Empty Save keeps the inline error "Enter the printer's IP address."
   and does not change config. Cancel/Escape unchanged.
3. **Saving a changed IP works from every state:**
   - `idle`: config is stored; next Camera ON uses the new host.
   - ACTIVE states (`connecting`, `live`, `stalled`, `reconnecting`, `offline`): existing `setConfig`
     active-branch reconnects the client to the new host; verify it happens (host changed → fresh connect).
   - **`error` (terminal)**: with a *wrong* IP a user reaches `error` (e.g. "no video after 3 attempts…",
     or token/decoder errors). Changing the IP from one non-empty value to another MUST clear the terminal
     error so the widget returns to `idle`/Off and can be switched on again. Today's F-02 reset only fires
     when `oldHost` was empty: `if (!oldHost && config.host && client.state === 'error') client.setState('idle')`
     in `src/viewer/app.mjs` `k2.setConfig`. Generalize: any host change while `client.state === 'error'`
     → `client.setState('idle')` (detail cleared) — and make sure the reconnect branch doesn't run on a
     state that was just reset to idle. Confirm wrong-IP → error → fix IP → Save → bar shows Off (no stale
     error) → switch ON → connects to the new host.
4. No regressions: first-run flow (no IP: hint "Set printer IP to start" + button), live edit reconnect,
   right-click → Configure behaviour, status polling, Validator, writeConfig path, and the round-6b
   scoping fix (pushConfig/Connections inside fullRepresentation).
5. `qmllint` on all three QML files + `node --test tests/` (19/19) must pass; quote output.

## Files you own

- `src/plasmoid/contents/ui/main.qml` and `src/viewer/app.mjs` ONLY.
- Specs are spliced by the coordinator — don't touch `docs/`. Do not `git add -A`.
- Commit each file with a clear message, e.g.
  `fix: Set IP… always available; clear terminal error on host change`
  (`git add <explicit paths> && git commit -m "…"`).

## Verification expectations (evidence in your report)

- A harness or scripted check for the changed logic: (a) visibility expression independent of `printerIp`;
  (b) the app.mjs setConfig branch table (idle / active / error → expected outcome) — reproduce the
  wrong-IP-to-error-to-fix sequence if feasible in Node by simulating the state fields, or a minimal
  offscreen harness, and quote the output. State honestly what you could and couldn't exercise live.
- Report `STATUS`, `SUMMARY`, `FILES` (line ranges), `EVIDENCE`, `QUESTIONS`, `NEXT`, commit hash.

## Standing orders (non-negotiable)

**Produce well-written, robust, and SECURE code.** Idiomatic, consistent with the file; validate input
(keep the validator); no silent failure; no secrets; minimal diff. **Iterate on the code**: review your
diff as a hostile reviewer, fix weaknesses, re-run gates, review again. Report what changed.

Do not restart plasmashell, do not open windows on the owner's desktop, do not pkill; offscreen harnesses
under `~/.hermes/cache/scratch` only, and remove them after use.
