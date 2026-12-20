# Architecture

Burn the Page has three layers that know as little about each other as possible:

| Layer | Folder | Knows about |
| --- | --- | --- |
| **Engine** | `src/engine/` | The DOM. No React, no OpenUI, no Chrome APIs. |
| **UI** | `src/ui/` | OpenUI, React and the engine's bridge. |
| **Hosts** | `src/extension/`, `src/site/` | Where the burner runs and how it reaches Claude. |

The same `createBurner(host)` from [src/ui/controller.jsx](../src/ui/controller.jsx) runs in the extension's content script and in the demo sites. A host only provides `settings()` and, optionally, `streamPlan()`.

## 1. Scan: the page model

[scan.js](../src/engine/scan.js) walks every element, descending into open shadow roots and skipping our own host element and anything marked `data-btp-ignore`.

For each **rendered** element (`checkVisibility` plus a size check), it classifies:

- **Controls**: text, textarea, select, checkbox, radio (one entry per group), file, button, link, contenteditable, and `iframe` (as an opaque frame).
- **Text worth keeping**: alerts and validation errors, prices (with their row, so "Total $461.70" stays together), urgency copy ("Only 2 seats left"), and countdowns.
- **Headings** (`h1`–`h6`, `legend`, `role=heading`), used as each control's *context*.

Every kept element gets a stable short ref from the [registry](../src/engine/registry.js): `e12` for controls, `t3` for text, `f1` for frames. Refs come from a `WeakMap`, so re-scanning the same element gives the same ref.

Each control carries what a model needs to reason about it:

```
id, kind, label, context (nearest heading), region, required, type, value
(passwords masked), options, checked, invalid, disabled, href, submit,
prominence (how visually loud it is), score (how likely it is the primary action),
flags: upsell, prechecked, confirmshaming
```

**Regions** are what make burning possible. A control is in `main`, `header`, `nav`, `footer`, `aside`, `dialog`, `cookie-banner`, `popup` (survey and newsletter dialogs), or `other` (outside `<main>` on pages that have one: promo bars, chat bubbles). Cookie banners are found by id, class or label on any close ancestor, because they are usually plain `div`s.

## 2. Serialize: what Claude sees

[serialize.js](../src/engine/serialize.js) turns the model into a compact, line-per-control dump. Main-region controls come first; the list is capped at 300 controls.

```
URL: https://skycramp.example/checkout
USER INTENT: (not given — infer the main task this page exists for)
STATS: 840 elements on the page, 14 visible controls, 6 hidden controls

HEADINGS:
  h1 "Complete your booking"
  h2 "Passenger details"

CONTROLS (ref kind label …):
  e3 text "First name *" required «Passenger details»
  e8 checkbox "Add Travel Insurance (+$39.00)" checked !PRECHECKED-PAID-ADDON «Extras»
  e11 button "No thanks, I don't care about my safety" !confirmshaming «Extras»
  e13 button "Continue to payment" prominent submit «Passenger details»
  e1 link "Flights" @nav

TEXT (ref kind text) — use these refs for live facts:
  t3 price "Total $461.70" @aside
```

## 3. Rebuild: OpenUI Lang

The Burn Kit ([kit-schema.js](../src/ui/kit-schema.js)) is an OpenUI library: 13 components defined with `defineComponent` and zod schemas, plus two custom actions defined with `defineAction`:

- `@Press(ref)`: click the real element `ref`.
- `@Reveal(ref)`: peek at the page and spotlight the real element.

`library.prompt()` generates the system prompt from those definitions. [prompt.js](../src/ui/prompt.js) adds a preamble and rules that make the result trustworthy: never invent a ref, one primary button, every required field, flag dark patterns, keep pre-ticked boxes visible, use `Secure` for frames.

### Claude mode

The content script opens a port to the service worker ([background.js](../src/extension/background.js)) and sends `{system, user}`. The worker calls the Messages API with streaming:

- Model from settings (default `claude-opus-5-5`), `max_tokens: 16000`, `output_config.effort` from settings (default `low`: rebuilding a page is a layout task, not a research task).
- The system prompt is identical on every call, so it is marked with `cache_control`.
- For Opus and Sonnet, server-side fallbacks (`fallbacks: "default"`) retry on another model if a safety classifier declines; a `refusal` stop reason is reported as an error and the instant plan is shown instead.
- Only `text_delta` text is forwarded to the page. The key never leaves the worker.

The controller strips anything before `root =` (and code fences), and hands the growing text to OpenUI's `<Renderer isStreaming>`. Because the root statement comes first, the screen appears immediately and fills in as Claude writes.

### Instant mode

[heuristics.js](../src/engine/heuristics.js) writes the same language without a model:

- **Form pages**: fields grouped by heading; when the page marks required fields, only those are shown and the rest fold into "More details (optional)"; the highest-scoring submit becomes the primary `@Press`; "Back"/"Cancel" become quiet buttons; payment iframes become `Secure`.
- **Portals**: links ranked by relevance to your goal, prominence and region; the site's main search; follow-up goals as `Suggest`.
- **Everywhere**: `Progress` from "Step N of M", `Facts` with the total first (prices from the sidebar count; upsell prices never become the headline), `Trap`s for pre-ticked boxes, hidden fees, urgency and confirmshaming, a success `Note` with the reference number on confirmation pages.

Every instant program is checked in the tests with OpenUI's own `createParser`: no parse errors, no unresolved references, no orphaned statements.

## 4. Render and wire: the bridge

[kit.jsx](../src/ui/kit.jsx) implements each component in React. Components that take a ref call `useLive(ref)`, which subscribes to the [bridge](../src/engine/bridge.js):

**Screen → page**

- Text: the native `value` setter (so React's value tracker sees the change), then `input` and `change` events.
- Checkbox and radio: a real click, so the page's handlers run (and its total updates).
- Buttons: a pointer/mouse event sequence for custom elements, then `click()`; `<button type=submit>` submits the form natively.
- Focus/blur are replayed so "validate on blur" pages show their errors.

**Page → screen**

- `input`/`change` listeners on the real element, plus a 400 ms poll of a cheap signature per subscribed ref (catches values set by scripts, `aria-invalid` errors and disabled states).
- `Fact` re-reads its text ref, so totals update live and flash when they change.
- If a ref's element disappears, its control is hidden rather than left dangling.

**Step changes**

A `MutationObserver` (debounced) compares a signature of the page's headings and controls with the one taken at burn time. When similarity drops below 0.55, or the URL changes, the screen rebuilds itself ("The page moved on — rebuilding.").

## 5. Isolation

- The overlay lives in a shadow root on `<burn-the-page-root>`, styled through `adoptedStyleSheets`, so the page's CSS can't reach it and ours can't leak out.
- Keyboard, input, paste and wheel events are stopped at the host so the page's shortcuts don't fire while you type.
- The page underneath is scroll-locked while burned; Esc unlocks it for peeking.
- React renders into its own element inside `.root`, so React's first-render container cleanup can't remove the fire canvas.

## 6. Extension

- **Manifest V3**, `activeTab` + `scripting`: the content script is injected only when you burn (toolbar, `Alt+Shift+B`, context menu, popup).
- `optional_host_permissions` are requested per site for "Keep burning on this site", which re-injects after each page load on that origin.
- `@openuidev/react-lang` loads a devtools helper from a CDN in development builds. The build replaces `@openuidev/devtools` with a stub and sets `NODE_ENV=production`, so the extension never fetches remote code.

## 7. The fire

[fire.js](../src/ui/fire.js) draws a jagged fire front, a scorch band, glow and embers on a canvas, while the same progress value drives a CSS mask (`--burn`) that reveals the rebuilt screen from the bottom up. It honours `prefers-reduced-motion` and has timeouts so a throttled tab never gets stuck mid-burn.
