# Saved-rhythm verification

## Artifact
- Base: 7521dd18a1582abdc30de04b3bd98197b8f000f6.
- Product scope: src/draft-storage.js, src/saved-rhythms.js, src/use-editor.js, src/toolbar.jsx, src/editor.css.
- Test scope: test/saved-rhythms.test.js and evidence/rhythm-save-browser.js.

## Direct browser checks
- Disposable agent-browser session: rhythm-save.
- App: http://127.0.0.1:5197, npm run dev -- --port 5197 --strictPort.
- Used UI clicks to enter one note, set BPM 105, and save two independent snapshots with the same name.
- Second save used Enter in the name field. Reloaded the page before the fresh-read checks.
- Command: agent-browser --session rhythm-save eval "$(< evidence/rhythm-save-browser.js)".
- Observed: passed 25 assertions. Coverage: two saves survive reload, fresh list, canceled load/delete, saved BPM and notation, reset cursor/history, confirmed delete isolation, handler guards for running/starting, failed save/delete/load, preserved workspace references and storage bytes, corrupt-data preservation, successful load with transient-state reset, actual practice trigger disabled and restored after stop.
- Used a temporary React hook probe in the same browser for guarded-handler and failure injection checks. Restored Storage.prototype and window.confirm, unmounted the probe, and removed its host.
- Initial probe failed because optimized CommonJS React modules expose a default export. Corrected only the evidence script, restarted the disposable session, and reran all 25 assertions successfully.
- Additional command: open saved selector, snapshot, Escape twice, inspect document.activeElement. Observed saved option present, panelClosed=true, triggerFocused=true.
- agent-browser --session rhythm-save errors returned no page errors.

## Visual checks
- Inspected /tmp/rhythm-save-desktop.png at 1280px and /tmp/rhythm-save-mobile.png at 390px.
- The library panel shows the name field, independent save action, saved selector, load/delete controls, success status, snapshot explanation, and local-only warning.
- Mobile panel bounds: left=22, right=312, width=290, viewport=390. No horizontal page overflow: scrollWidth=375.
- Screenshots stay outside the commit because they are one-off visual evidence.

## Regression evidence
- Baseline: 73 Node tests passed; React check failed because Vite was absent. Dev server also failed with vite: command not found.
- User authorized npm ci. Observed 153 packages added, zero vulnerabilities. No dependency manifests changed.
- First feature suite: 78/79 passed. One fixture incorrectly combined Swing with unsupported 6/8. Corrected the fixture to supported 4/4; no product workaround.
- Final command: npm test && npm run build. Exit 0; 79/79 Node tests, 7 React SVG assertions, and Vite production build passed (916ms).

## Review and verdict
- Fresh nonauthor reviewer rhythm-save-reviewer: no findings, no essential evidence gaps.
- Independently reran 79 Node tests, 7 React assertions, build, and a custom two-measure 7/8 complete musical roundtrip with unchanged bytes after missing-ID delete.
- Reviewer verified all seven scoped artifact hashes before and after checks. No product edits or corrections followed review.
- Review report: .pi/crew/rhythm-save-reviewer/result.md.
- Verify Result: verified. Feature acceptance complete; local commit pending.

## Limits
- No cloud, import/export, practice-result persistence, or cross-tab transactional writes.
- Site-data removal deletes local data. Concurrent tab writes use localStorage last-write-wins.
