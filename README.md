<div align="center">

<img src="site/assets/icon.png" width="88" alt="">

# Burn the Page

**Any cluttered website, rebuilt as the one screen you need. Every button still works.**

A Chrome extension that reads a messy page (an airline checkout, a government portal), has Claude rebuild it as a single calm screen in **OpenUI Lang**, and wires every field and button on that screen back to the real page.

Built for [Burn the Chat](https://burnthechat.com), the OpenUI buildathon.

[![CI](https://github.com/BoyofMars/burn-the-page/actions/workflows/ci.yml/badge.svg)](https://github.com/BoyofMars/burn-the-page/actions/workflows/ci.yml)

</div>

| The page you got | The page you needed |
| --- | --- |
| ![A cluttered airline checkout with a countdown, ads, upsells and a cookie wall](docs/media/checkout-before.jpg) | ![The same checkout burned down to a total and the required fields](docs/media/checkout-burned.jpg) |
| ![A government portal with a survey pop-up, a mega-menu and dozens of tiles](docs/media/portal-before.jpg) | ![The portal rebuilt around the goal "renew my parking permit"](docs/media/portal-burned.jpg) |

## Why

The web is full of pages where the thing you came to do is hidden under everything the site wants you to do. Burn the Page doesn't summarise those pages or chat about them. It hands you a better interface for them, live.

- **It's a real UI, not a description.** Claude answers with an OpenUI Lang program built from the Burn Kit (13 components). OpenUI's renderer streams it onto the screen as Claude writes it.
- **It's wired to the real page.** Typing in the new screen types into the real input, with the events React, Vue and Angular listen for. Ticking a switch ticks the real checkbox. "Continue" clicks the real button. When the page changes (a new total, an error, the next step), the screen follows.
- **It calls out dark patterns.** Pre-ticked add-ons and opt-ins, fake countdowns, "only 2 left", guilt-trip buttons and fees baked into the total are named in plain words, with a switch right there to undo them.
- **Nothing is gone.** Burned means out of the way, not deleted. "All controls" lists everything on the page, and Esc peeks at the original.

## Try it in 30 seconds (no install)

```powershell
npm install
npm run build
npm run serve
```

Open <http://localhost:4173> and click **Burn this page** on either demo:

- **SkyCramp Air** (`/demo/skycramp/`): an 84-control checkout with a "price held" timer, pre-ticked insurance, a confirmshaming opt-out, a hidden convenience fee, a payment iframe and three steps. Untick the insurance on the burned screen and watch the real total change.
- **Westmarch DPRP** (`/demo/permits/`): a government portal with a survey pop-up and 24 service tiles. Type *renew my parking permit* in the top bar, follow the link, and the 26-field form arrives already burned: 8 fields, a pre-ticked donation flagged, and the reference number on the confirmation page.

Both demo sites are fictional and run the exact same code as the extension, in Instant mode (no AI, nothing leaves the page).

## Install the extension

1. `npm install` and `npm run build`.
2. Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and pick `dist/extension`.
3. The settings page opens. To use Claude, paste an Anthropic API key from [console.anthropic.com](https://console.anthropic.com/settings/keys) and click **Test connection**. Without a key, everything works in Instant mode.

Chrome 120 or newer. Edge and other Chromium browsers work the same way.

## Use it

| Do | How |
| --- | --- |
| Burn the current page | `Alt+Shift+B`, the toolbar flame, or right-click → **Burn this page** |
| Rebuild around a goal | Type it in the top bar: "renew my permit", "cheapest option", "cancel my subscription" |
| See the original | `Esc` (and `Esc` again to come back) |
| Find something that was burned | **All controls** in the footer (searchable, still wired) |
| Fill a secure card field | **Fill on page**: it spotlights the real iframe |
| Stay burned across page loads | Popup → **Keep burning on this site** (asks for permission for that one site) |
| Put the page back | **Restore**, or `Alt+Shift+B` again |

Settings: model (Claude Opus 5.5 by default, or Sonnet 5.5 / Haiku 5.5), effort, the fire animation, auto-rebuild on step changes, and Claude vs Instant mode.

## How it works

```mermaid
flowchart LR
  A[Real page] -->|scan: controls, text, regions,<br/>dark patterns, refs e12 / t3 / f1| B[Page model]
  B -->|compact text dump| C[Claude]
  C -->|streams OpenUI Lang| D[OpenUI Renderer<br/>+ Burn Kit]
  B -->|Instant mode| P[Local planner] -->|OpenUI Lang| D
  D -->|Field / Button / Trap by ref| E[Bridge]
  E -->|set value, click, tick<br/>with real events| A
  A -->|input, change, polling,<br/>MutationObserver| E
```

1. **Scan** ([src/engine/scan.js](src/engine/scan.js)). Walks the DOM (including open shadow roots) and records every visible control with a short ref (`e12`), its label, section, region (main, nav, aside, dialog, cookie banner, pop-up), whether it is required, and flags like pre-ticked add-on or confirmshaming. It also records prices, errors and urgency copy as text refs (`t3`) and payment iframes as frame refs (`f1`). Passwords are masked; iframes are never read.
2. **Rebuild**. The model is serialised into a compact dump ([src/engine/serialize.js](src/engine/serialize.js)) and sent to Claude with a system prompt that OpenUI generates from the Burn Kit library ([src/ui/prompt.js](src/ui/prompt.js)). Claude streams back OpenUI Lang. Without a key, a deterministic planner ([src/engine/heuristics.js](src/engine/heuristics.js)) writes the same language locally in a few milliseconds, and Claude falls back to it if a call fails.
3. **Render and wire**. OpenUI's `<Renderer>` parses and renders the program as it streams, inside a shadow DOM so the page's CSS can't touch it. Each Burn Kit component resolves its ref through the bridge ([src/engine/bridge.js](src/engine/bridge.js)), which replays your input on the real element and pushes the page's changes back. A watcher rebuilds the screen when the page moves to its next step.

More detail in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## How OpenUI does the work

OpenUI is the whole interface layer, not a decoration:

| OpenUI API | Where | What it does here |
| --- | --- | --- |
| `defineComponent` + zod schemas | [src/ui/kit-schema.js](src/ui/kit-schema.js) | Defines the 13 Burn Kit components Claude is allowed to use |
| `defineAction` | [src/ui/kit-schema.js](src/ui/kit-schema.js) | `@Press(ref)` and `@Reveal(ref)`: custom actions that click a real button or spotlight a real element |
| `createLibrary` | [src/ui/kit-schema.js](src/ui/kit-schema.js), used by [src/ui/kit.jsx](src/ui/kit.jsx) | Binds the schemas to the React renderers (and to stubs in tests) |
| `library.prompt()` | [src/ui/prompt.js](src/ui/prompt.js) | Generates Claude's system prompt (component signatures, syntax, examples) from the library |
| `<Renderer isStreaming onAction>` | [src/ui/App.jsx](src/ui/App.jsx) | Streams Claude's program onto the screen and routes actions to the bridge |
| `useTriggerAction`, `useIsStreaming` | [src/ui/kit.jsx](src/ui/kit.jsx) | Buttons and suggestion chips fire actions; the screen shows progress while streaming |
| `createParser` | [tests/planner.test.js](tests/planner.test.js) | Validates that every program the planner writes parses with no errors, unresolved refs or orphans |

### The Burn Kit

| Component | Purpose |
| --- | --- |
| `Screen(title, summary, children)` | The rebuilt page |
| `Progress(current, total, label?)` | "Step 2 of 4" for multi-step flows |
| `Facts(items)` / `Fact(label, source, emphasis?)` | Totals, dates and references, bound live to page text |
| `Section(title, children, optional?)` | A group of fields; optional ones fold away |
| `Field(ref, label, hint?)` | Becomes the right control for the ref: text, select, radio, switch or file |
| `Button(label, action, variant?)` | `@Press(ref)` clicks the real button |
| `Trap(kind, message, ref?)` | A dark pattern, named, with an inline switch for pre-ticked boxes |
| `Links(items)` / `Link(ref, label, description?)` | The few destinations that matter on a portal |
| `Note(text, tone?)` | Errors, requirements, confirmations |
| `Secure(ref, label)` | A payment iframe we deliberately don't mirror |
| `Suggest(prompts)` | Follow-up goals that rebuild the screen |

## Privacy

- **Instant mode never sends anything anywhere.** Scanning, planning and rendering happen in the page.
- **Claude mode** sends the page dump (labels, visible text, current field values, URL) to `api.anthropic.com` only, with your key. Password values are masked as `••••`, and content inside iframes (where card fields live) is never read.
- **The API key** stays in `chrome.storage.local` and is only used by the extension's service worker. Pages and content scripts never see it.
- **Permissions**: `activeTab` + `scripting` (the extension runs on a page only when you ask), `storage`, `contextMenus`, and host access to `api.anthropic.com`. "Keep burning on this site" asks for access to that one site, only when you turn it on.
- No analytics, no remote code: the OpenUI devtools loader is stubbed out at build time.

See [docs/PRIVACY.md](docs/PRIVACY.md).

## Project layout

```
src/
  engine/      scan, registry, bridge, serializer, instant planner (no DOM framework)
  ui/          Burn Kit (OpenUI library + React renderers), overlay app, fire, styles, controller
  extension/   MV3 manifest, service worker (Claude streaming), popup, options
  site/        in-page harness used by the demo sites
site/          landing page and the two fictional demo sites
tests/         node:test suites (planner, serializer, prompt, text helpers)
scripts/       esbuild build, static server, icon generator
docs/          architecture, privacy, demo script
```

## Development

| Command | What it does |
| --- | --- |
| `npm run build` | Builds `dist/extension` and `site/assets/burn.js` |
| `npm run dev` | Same, rebuilding on change |
| `npm test` | Runs the test suites (Node 22+) |
| `npm run serve` | Serves `site/` on <http://localhost:4173> |
| `node scripts/make-icons.mjs` | Regenerates the flame icons |

## Hackathon

- **Event:** Burn the Chat, the OpenUI buildathon ("a buildathon for AI that answers with UI").
- **Track:** Wildcard (OpenUI in a surprising setting: it renders inside *other people's websites* and drives them). It also fits Application.
- **Demo video and submission checklist:** [docs/DEMO.md](docs/DEMO.md).

## Limitations

- Canvas-drawn UIs and closed shadow roots can't be read. Cross-origin iframes (payment fields) are reached with "Fill on page" instead.
- Sites that re-render whole sections can replace the elements a ref points to. The screen then hides that control rather than show one that isn't wired; **Rebuild** picks it up again. Exotic custom widgets may still need a click on the original (Esc to peek).
- Instant mode is heuristic. Claude mode understands far more pages and goals.

## License

MIT. The demo sites are fictional; any resemblance to a real airline's checkout is the point, not a reference.
