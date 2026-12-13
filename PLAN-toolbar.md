# Toolbar redesign: authorized implementation

## Current contract

This plan supersedes the input proposals in the local RESEARCH-toolbar.md.
The user authorized execution after these decisions:

- Press a duration to add one note or rest and advance the cursor.
- Do not require an input-mode switch or a separate Add note action.
- Rest and dot controls stay on until the user turns them off.
- Rest and dots can combine. Preserve double dots through a secondary setting.
- A direct triplet action creates one complete group of notes.
- Triplet units stay independent of ordinary durations and modifiers.

## One atomic work unit

Update the toolbar, its editor handlers, surrounding selection controls, responsive styles, and tests together.
Separate rhythm entry, score setup, and practice controls.
Preserve the named-rhythm library and all current editor and practice functions.

### Interaction

1. Show common duration buttons with notation symbols and readable names.
2. Keep the active hand, Rest, and dot states visible.
3. Expose a direct triplet button and a separate tuplet-settings panel.
4. Put meter, grouping, BPM unit, feel, and destructive score actions in Score settings.
5. Keep Start, Stop, numeric BPM, five-BPM steps, audio mode, and applied BPM unit reachable.

More durations preserve whole through sixty-fourth values.
The More panel also selects single or double dots. The main dot toggle preserves that choice.
Other tuplet ratios retain their own explicit submit action and preview.
Selecting a score event moves the entry cursor; duration buttons do not silently become property controls.
Writing replaces fixed time, not ripple-inserts. Confirm authored-event replacement before submission.
Cancel and rejected writes preserve the score and cursor.

### Layout and state

Primary mobile controls need no horizontal toolbar scroll and use targets at least 44 CSS pixels high.
Keep timeline scrolling independent from the toolbar.
Retain the existing paper/green visual system and two-hand colors.
Disable editing during audio startup and practice. Close editor menus before practice starts.
Show fixed subdivision choices only for the fixed-subdivision audio mode.
Keep save failures and editor errors visible outside panels.

### Acceptance and delivery

- Verify direct mixed-duration entry, persistent rests/dots, tuplets, overwrite cancellation, undo/redo, and hand selection.
- Verify named-rhythm save/load, score settings, playback, live tempo, Stop, and results.
- Inspect desktop 1280x720 and mobile 390x844, responsive overflow, and keyboard/focus behavior.
- Run the test suite and production build.
- Complete a fresh nonauthor review and necessary affected-scope re-review.
- Commit only reviewed implementation, tests, and this plan locally. Do not push.

Local execution state and browser evidence live in evidence/toolbar-execution.md.
Run `npm test` and `npm run build` for automated checks.
For the optional end-to-end check, start `npm run dev -- --port 5178`, then run `node test/toolbar-browser.js`.
The browser check requires the existing `agent-browser` CLI and uses a separate disposable browser session.
No new dependency, score-format change, input parser, touch-scoring feature, or playback-engine rewrite belongs to this unit.
