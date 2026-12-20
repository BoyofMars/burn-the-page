# Privacy

Burn the Page works on the pages you choose, when you choose, and keeps as much as possible on your machine.

## What runs where

| Mode | What leaves your browser | Where it goes |
| --- | --- | --- |
| **Instant** | Nothing | — |
| **Claude** | A text dump of the page you burned (see below) | `api.anthropic.com`, with your API key |

The demo sites on the project website always run in Instant mode.

## What the page dump contains (Claude mode)

- The page URL, site name, title and language.
- Headings, and the label, section and type of each visible control, with its current value.
- Visible prices, errors and urgency text, and an excerpt of the main content (up to a few thousand characters).
- Your goal, if you typed one.

It never contains:

- **Password values.** They are replaced with `••••`.
- **Anything inside iframes**, which is where payment card fields usually live. Frames are listed by origin and title only.
- Cookies, local storage, browsing history or other tabs.

Anthropic's handling of API data is described in its [privacy policy](https://www.anthropic.com/legal/privacy) and commercial terms.

## Your API key

- Stored in `chrome.storage.local` (this device only, not synced).
- Read only by the extension's service worker, which makes the API call. Content scripts and web pages never receive it; the settings they get back contain the mode and model name, not the key.
- Remove it any time from the settings page, or by removing the extension.

## Permissions

| Permission | Why |
| --- | --- |
| `activeTab`, `scripting` | Inject the burner into the current tab when you click the toolbar button, press the shortcut or use the context menu. No access to other tabs. |
| `storage` | Settings and your API key. |
| `contextMenus` | "Burn this page" on right-click. |
| `https://api.anthropic.com/*` | Call Claude from the service worker. |
| Optional, per site | Only if you turn on **Keep burning on this site**, so the extension can re-burn that site after each page load. Turn it off in the popup. |

## No tracking, no remote code

There are no analytics, telemetry or third-party requests. All code ships inside the extension; the OpenUI devtools loader, which fetches from a CDN in development builds, is replaced with a stub at build time.
