# Contributing

Thanks for helping burn the web's worst pages.

## Setup

```powershell
npm install
npm run dev      # rebuilds the extension and the demo bundle on change
npm run serve    # http://localhost:4173
npm test
```

Load `dist/extension` as an unpacked extension in Chrome and press the reload icon on `chrome://extensions` after a rebuild.

## Where things go

- **A page isn't read correctly** (missing field, wrong label, wrong region): `src/engine/scan.js`. Add the case to `tests/fixtures.js` if it affects planning.
- **Instant mode picks the wrong things**: `src/engine/heuristics.js`, with a test in `tests/planner.test.js`. Every program must still parse with OpenUI's `createParser` (the tests check this).
- **Claude makes the wrong screen**: the rules and examples in `src/ui/prompt.js`. Keep them short; the component signatures come from the library.
- **A new component**: define its schema in `src/ui/kit-schema.js`, render it in `src/ui/kit.jsx`, style it in `src/ui/styles.js`, and mention it in the prompt rules if it needs guidance.
- **A control doesn't respond on some site**: `src/engine/bridge.js` (`setValue`, `press`).

## Rules of thumb

- Never render a control that isn't wired to a real element. Unknown refs render nothing.
- Never hide a pre-ticked box that costs money or signs someone up.
- Nothing leaves the browser in Instant mode, and the API key never leaves the service worker.
- Demo sites must stay obviously fictional.

## Commits

Small commits with conventional prefixes (`feat:`, `fix:`, `docs:`, `test:`, `chore:`). Run `npm test` and `npm run build` before pushing.
