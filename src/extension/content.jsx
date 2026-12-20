// Content script, injected on demand by the service worker.
// Runs in Chrome's isolated world: the page can't see or call it.
import { createBurner } from "../ui/controller.jsx";

if (!globalThis.__burnThePage) {
  const host = {
    settings: () => chrome.runtime.sendMessage({ type: "btp:settings" }),

    /** Stream an OpenUI Lang screen from Claude via the service worker. */
    streamPlan(request, cb) {
      const port = chrome.runtime.connect({ name: "btp-plan" });
      let finished = false;
      port.onMessage.addListener((m) => {
        if (finished) return;
        if (m.type === "text") cb.onText(m.text);
        else if (m.type === "done") {
          finished = true;
          cb.onDone(m);
          port.disconnect();
        } else if (m.type === "error") {
          finished = true;
          cb.onError(m.message);
          port.disconnect();
        }
      });
      port.onDisconnect.addListener(() => {
        if (!finished) {
          finished = true;
          cb.onError("The connection to Claude closed early.");
        }
      });
      port.postMessage(request);
      return () => {
        finished = true;
        try {
          port.disconnect();
        } catch {}
      };
    },
  };

  const burner = createBurner(host);
  globalThis.__burnThePage = burner;
  // Lets the demo sites' in-page harness step aside when the real extension is here.
  document.documentElement.setAttribute("data-btp-extension", "");

  chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
    switch (msg?.type) {
      case "btp:toggle":
        burner.toggle({});
        break;
      case "btp:burn":
        burner.burn({ intent: msg.intent ?? "" });
        break;
      case "btp:restore":
        burner.restore();
        break;
      case "btp:status":
        reply({ active: burner.isActive() });
        return;
      default:
        return;
    }
    reply({ ok: true });
  });
}
