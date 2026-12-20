# Changelog

## 0.1.0 — 2026-12-20

First release, built for Burn the Chat.

### Added

- Page scanner with stable refs for controls, text and frames, including open shadow roots, regions (main, nav, aside, dialog, cookie banner, pop-up) and dark-pattern flags.
- Two-way bridge: values, ticks and clicks are replayed on the real page with framework-friendly events; page changes flow back.
- Burn Kit: 13 OpenUI components and `@Press` / `@Reveal` actions; Claude's system prompt generated with `library.prompt()`.
- Claude mode: streaming from the extension's service worker (Opus 5.5 by default), with prompt caching and server-side fallbacks.
- Instant mode: a local planner that writes OpenUI Lang for forms, portals and confirmation pages.
- Overlay: fire animation, live facts, traps with inline undo, "All controls" drawer, Esc to peek, spotlight for secure frames, auto-rebuild on step changes.
- Chrome MV3 extension: popup with goal input, Claude/Instant switch and "Keep burning on this site"; settings page with key test; `Alt+Shift+B`; context menu.
- Fictional demo sites (SkyCramp Air checkout, Westmarch DPRP portal) and a landing page with a live embedded demo.
- Tests for the planner, serializer, prompt and text helpers.
