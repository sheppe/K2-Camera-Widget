# Round 8b — coordinator ruling on your open question (same round, tiny)

**Ruling: yes — broaden the terminal-error reset to mode changes too.**

Rationale: a terminal error can be caused by a mode mismatch (the error copy itself tells the user to
change mode), so any connection-affecting settings change must clear it; otherwise the same lockout
pattern repeats for mode.

## Change

In `src/viewer/app.mjs` `k2.setConfig`: clear a terminal error on **host OR mode** change while
`client.state === 'error'`:

```js
if ((oldHost !== config.host || oldMode !== config.mode) && client.state === 'error') client.setState('idle');
```

(update the comment to say "Any host or mode change clears a terminal error…").

## Verify

- Extend your state-branch table with: error + mode-only change → `idle`, empty detail, no reconnect;
  switch ON connects with the new mode. Re-run the harness (static/stubbed is fine, as before).
- `qmllint` unchanged files not needed; `node --test tests/` 19/19 if you touch nothing else.
- Commit `src/viewer/app.mjs` only: `fix: clear terminal error on mode change too`.
- Reply DONE with commit hash + the new harness PASS lines. Nothing else changes.
