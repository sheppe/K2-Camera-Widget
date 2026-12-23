# Coding brief — ux-designer — Round 3: UX review of the widget surface (phases 04+05)

Repo: /home/sheppe/projects/K2-Camera-Widget   Branch: main

Goal: Review the user-facing surface of the K2 Camera Widget — a KDE Plasma 6 desktop widget showing a live Creality K2 printer camera with an on/off toggle. The engineer has implemented the widget shell (phase 04) and the video/toggle/settings surface (phase 05). You review, you do not build.

## Context for the review

- The widget is a small, always-visible desktop widget. Core interaction: flip a switch ON → live printer camera appears (2 s); OFF → truly disconnects. Secondary: right-click → Configure (printer IP, connection mode auto/legacy/token, auto-reconnect, video fit); status feedback (off / connecting / live / stalled / reconnecting / offline / error); an embedded viewer page with its own Settings/Debug/Reconnect controls and a Camera checkbox.
- Users are hobbyist 3D-printer owners. The printer is on the LAN; failures to anticipate: printer off, wrong IP, token-era firmware quirks.

## Files to review

- `src/plasmoid/contents/ui/main.qml` — widget shell: WebEngineView, QML toggle Switch (top-right), status bar (bottom).
- `src/plasmoid/contents/config/config.qml` + `src/plasmoid/contents/config/configGeneral.qml` — settings dialog.
- `src/viewer/viewer.html` — the embedded viewer page (controls top-right, settings panel top-left, debug overlay, status line bottom-left).
- `src/plasmoid/contents/ui/viewer.html` — the generated single-file build (if absent, use `src/viewer/viewer.html`; note the difference).
- Reference for required behaviors: `docs/PLAN.md` (feed reliability requirements R1–R8) and `docs/spec/05-bridge-settings.md`.

## Review criteria

1. **Toggle & affordances:** is the on/off switch discoverable and unambiguous? Does it reflect real state (not just user intent) when the feed stalls/offlines?
2. **Status feedback:** are the seven states distinguishable to a glance? Is the error/offline text actionable ("set the printer IP", "try Connection mode = Token")?
3. **Settings dialog:** labels, defaults, terminology (is "Token (newer firmware)" understandable?), order, validation of the IP field.
4. **Resize/layout:** how does the video behave at widget minimum vs large sizes (object-fit contain/cover)? Any dead space or control overlap?
5. **Theming:** KDE convention — QML must use Plasma theme values, NEVER hardcoded colors. Flag every hardcoded color in the QML files with line numbers and the theme token that should replace it. (The viewer's HTML palette is self-contained and may stay dark-only — comment on its contrast/readability instead.)
6. **Dual-control consistency:** the widget has BOTH a QML switch and an HTML "Camera" checkbox (plus HTML Reconnect). Assess redundancy/confusion risk and recommend which surface should own what.
7. **Accessibility basics:** text size at widget scale, contrast of status text on video, focus/keyboard reachability of the toggle.

## Definition of done

- `docs/goal/verification/ux-round2.md` exists with: numbered findings (P1 blocking / P2 should-fix / P3 nice-to-have), each with file:line and a concrete recommended change; a short overall verdict. Where you recommend a change, specify exactly which file and what text/values to use — the software-engineer will apply your wording verbatim.

## Owned paths

- `docs/goal/verification/ux-round2.md` only. Never touch `src/`, `tests/`, `scripts/`. Do NOT commit.

## Constraints

- No GUI session available — review the code and markup statically. No printer, no browser, no installs.

## Standing orders (non-negotiable)

Be concrete, not atmospheric: every finding names a line and proposes a specific replacement. Distinguish real usability failures from taste. A desktop widget is not a website — weigh always-visible surface area and glanceability over feature completeness.

## Report back

```
STATUS: DONE | PARTIAL | BLOCKED
SUMMARY: ...
FILES: ...
EVIDENCE: <file:line quotes backing each finding>
QUESTIONS: ...
NEXT: ...
```
