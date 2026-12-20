// Service worker: injects the burner on demand (activeTab — no blanket access
// to your browsing), and streams screens from Claude. The API key never leaves
// this worker; content scripts only ever receive OpenUI Lang text.
import Anthropic from "@anthropic-ai/sdk";
import { MODELS, loadSettings, saveSettings } from "./settings.js";

async function inject(tabId) {
  await chrome.scripting.executeScript({ target: { tabId }, files: ["content.js"] });
}

async function send(tabId, message) {
  try {
    await inject(tabId);
    return await chrome.tabs.sendMessage(tabId, message);
  } catch (err) {
    return { ok: false, error: String(err?.message ?? err) };
  }
}

// ---- entry points: toolbar popup, keyboard shortcut, right-click menu ------

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  chrome.contextMenus.create({ id: "burn-page", title: "Burn this page", contexts: ["page", "selection", "link"] });
  if (reason === "install") chrome.runtime.openOptionsPage();
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "burn-page" && tab?.id) send(tab.id, { type: "btp:burn", intent: info.selectionText ? `Help me with: ${info.selectionText}` : "" });
});

chrome.commands.onCommand.addListener((command, tab) => {
  if (command === "burn-page" && tab?.id) send(tab.id, { type: "btp:toggle" });
});

// "Keep burning on this site": re-burn after each page load on opted-in origins.
chrome.tabs.onUpdated.addListener(async (tabId, info, tab) => {
  if (info.status !== "complete" || !tab.url) return;
  let origin;
  try {
    origin = new URL(tab.url).origin;
  } catch {
    return;
  }
  const { sticky } = await loadSettings();
  if (!sticky.includes(origin)) return;
  if (!(await chrome.permissions.contains({ origins: [`${origin}/*`] }))) return;
  send(tabId, { type: "btp:burn", intent: "" });
});

// ---- messages from the popup, options page and content script ------------

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  (async () => {
    const s = await loadSettings();
    switch (msg?.type) {
      case "btp:settings": {
        // What the content script is allowed to know. No key.
        const ai = s.mode === "ai" && !!s.apiKey;
        return reply({ mode: ai ? "ai" : "instant", modelLabel: MODELS[s.model] ?? s.model, fire: s.fire, autoRebuild: s.autoRebuild });
      }
      case "btp:popup-burn":
        return reply(await send(msg.tabId, { type: "btp:burn", intent: msg.intent ?? "" }));
      case "btp:popup-restore":
        return reply(await send(msg.tabId, { type: "btp:restore" }));
      case "btp:status":
        try {
          return reply(await chrome.tabs.sendMessage(msg.tabId, { type: "btp:status" }));
        } catch {
          return reply({ active: false });
        }
      case "btp:test":
        return reply(await testKey(msg.apiKey ?? s.apiKey, msg.model ?? s.model));
      case "btp:sticky": {
        const set = new Set(s.sticky);
        msg.on ? set.add(msg.origin) : set.delete(msg.origin);
        await saveSettings({ sticky: [...set] });
        return reply({ ok: true });
      }
      default:
        return reply({ ok: false, error: "unknown message" });
    }
  })();
  return true; // async reply
});

// ---- Claude ---------------------------------------------------------------

function friendlyError(err) {
  if (err instanceof Anthropic.AuthenticationError) return "Claude rejected the API key. Check it in settings.";
  if (err instanceof Anthropic.PermissionDeniedError) return "This API key can't use that model.";
  if (err instanceof Anthropic.NotFoundError) return "That model isn't available to this key.";
  if (err instanceof Anthropic.RateLimitError) return "Claude is rate-limiting this key. Try again in a moment.";
  if (err instanceof Anthropic.BadRequestError) return `Claude couldn't take this request (${err.message.slice(0, 120)}).`;
  if (err instanceof Anthropic.APIConnectionError) return "Couldn't reach Claude. Are you online?";
  if (err instanceof Anthropic.APIError) return `Claude returned an error (${err.status ?? "unknown"}).`;
  return String(err?.message ?? err);
}

async function testKey(apiKey, model) {
  if (!apiKey) return { ok: false, error: "Paste an API key first." };
  try {
    const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 0 });
    const info = await client.models.retrieve(model);
    return { ok: true, model: info.display_name ?? model };
  } catch (err) {
    return { ok: false, error: friendlyError(err) };
  }
}

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== "btp-plan") return;
  let stream = null;
  let closed = false;
  port.onDisconnect.addListener(() => {
    closed = true;
    stream?.abort();
  });
  const post = (m) => {
    if (!closed) port.postMessage(m);
  };

  port.onMessage.addListener(async ({ system, user }) => {
    const s = await loadSettings();
    if (!s.apiKey) return post({ type: "error", message: "No API key is set." });
    try {
      const client = new Anthropic({ apiKey: s.apiKey, dangerouslyAllowBrowser: true });
      const params = {
        model: s.model,
        max_tokens: 16000,
        output_config: { effort: s.effort },
        // The system prompt is generated by OpenUI and identical on every call, so cache it.
        system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
        messages: [{ role: "user", content: user }],
      };
      // Opus/Sonnet: if a safety classifier declines, let the API retry on its fallback model.
      if (s.model !== "claude-haiku-5-5") {
        params.betas = ["server-side-fallback-2026-07-01"];
        params.fallbacks = "default";
      }
      stream = params.betas ? client.beta.messages.stream(params) : client.messages.stream(params);
      for await (const event of stream) {
        if (closed) break;
        if (event.type === "content_block_delta" && event.delta.type === "text_delta") post({ type: "text", text: event.delta.text });
      }
      if (closed) return;
      const final = await stream.finalMessage();
      if (final.stop_reason === "refusal") return post({ type: "error", message: "Claude declined to rebuild this page." });
      post({ type: "done", stopReason: final.stop_reason, model: final.model, usage: final.usage });
    } catch (err) {
      if (closed || err instanceof Anthropic.APIUserAbortError) return;
      post({ type: "error", message: friendlyError(err) });
    }
  });
});
