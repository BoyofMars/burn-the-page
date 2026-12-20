// Settings shared by the service worker, popup and options page.
// The API key lives in chrome.storage.local (never sync, never sent to pages).

export const MODELS = {
  "claude-opus-5-5": "Claude Opus 5.5",
  "claude-sonnet-5-5": "Claude Sonnet 5.5",
  "claude-haiku-5-5": "Claude Haiku 5.5",
};

export const DEFAULTS = {
  apiKey: "",
  mode: "ai", // "ai" uses Claude when a key is set; "instant" never calls a model
  model: "claude-opus-5-5",
  effort: "low",
  fire: true,
  autoRebuild: true,
  sticky: [], // origins where the page is burned automatically on load
};

export async function loadSettings() {
  const stored = await chrome.storage.local.get(Object.keys(DEFAULTS));
  return { ...DEFAULTS, ...stored };
}

export async function saveSettings(patch) {
  await chrome.storage.local.set(patch);
}
