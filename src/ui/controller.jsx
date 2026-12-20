// The burner: owns the overlay, the scan → plan → render loop, the fire,
// and keeping the rebuilt screen honest as the real page changes.
//
// It is host-agnostic. The extension passes a host that can stream a plan from
// Claude through the service worker; the demo site passes one without AI.
import { createRoot } from "react-dom/client";
import { createRegistry } from "../engine/registry.js";
import { createBridge } from "../engine/bridge.js";
import { HOST_TAG, pageSignature, scanPage, similarity } from "../engine/scan.js";
import { planScreen } from "../engine/heuristics.js";
import { serializePage } from "../engine/serialize.js";
import { clean } from "../engine/text.js";
import { buildSystemPrompt } from "./prompt.js";
import { playBurn } from "./fire.js";
import { css } from "./styles.js";
import { kit } from "./kit.jsx";
import { App } from "./App.jsx";

function createStore(initial) {
  let state = initial;
  const listeners = new Set();
  return {
    get: () => state,
    set(patch) {
      state = { ...state, ...(typeof patch === "function" ? patch(state) : patch) };
      listeners.forEach((l) => l());
    },
    subscribe(l) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
}

/** Strip code fences or chatter a model might wrap around the program. */
export function cleanProgram(text) {
  let t = String(text ?? "");
  t = t.replace(/^\s*```[a-z-]*\s*\n?/i, "");
  t = t.replace(/\n?```\s*$/i, "");
  const i = t.search(/^root\s*=/m);
  return i > 0 ? t.slice(i) : t;
}

/**
 * @param {object} host
 * @param {() => Promise<{mode: "ai"|"instant", modelLabel?: string, autoRebuild?: boolean, fire?: boolean}>} host.settings
 * @param {(req: {system: string, user: string}, cb: {onText: Function, onDone: Function, onError: Function}) => (() => void)} [host.streamPlan]
 */
export function createBurner(host) {
  const registry = createRegistry();
  const bridge = createBridge(registry);
  const system = buildSystemPrompt(kit);
  const store = createStore({
    active: false,
    phase: "idle",
    response: "",
    version: 0,
    mode: "instant",
    modelLabel: "",
    intent: "",
    model: null,
    peek: false,
    drawer: false,
    toasts: [],
    spotlight: null,
    startedAt: 0,
  });

  let hostEl = null;
  let rootEl = null;
  let reactRoot = null;
  let layer = null;
  let cancelStream = null;
  let observer = null;
  let signature = [];
  let lastUrl = location.href;
  let urlTimer = null;
  let savedOverflow = null;
  let spotlightTimer = null;
  let toastId = 0;
  let settings = { mode: "instant", autoRebuild: true, fire: true };
  let rebuildTimer = null;

  const toast = (text, tone = "", ms = 3600) => {
    const id = ++toastId;
    store.set((s) => ({ toasts: [...s.toasts.slice(-2), { id, text, tone }] }));
    setTimeout(() => store.set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), ms);
  };

  const lockScroll = (on) => {
    const de = document.documentElement;
    if (on) {
      if (savedOverflow === null) savedOverflow = de.style.overflow;
      de.style.overflow = "hidden";
    } else if (savedOverflow !== null) {
      de.style.overflow = savedOverflow;
      savedOverflow = null;
    }
  };

  function mount() {
    if (hostEl?.isConnected) return;
    hostEl = document.createElement(HOST_TAG);
    hostEl.setAttribute("style", "all: initial; position: fixed; inset: 0; z-index: 2147483647; display: block;");
    const shadow = hostEl.attachShadow({ mode: "open" });
    try {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(css);
      shadow.adoptedStyleSheets = [sheet];
    } catch {
      const style = document.createElement("style");
      style.textContent = css;
      shadow.appendChild(style);
    }
    rootEl = document.createElement("div");
    rootEl.className = "root";
    shadow.appendChild(rootEl);
    // Keep the page's own keyboard shortcuts from reacting to our typing.
    for (const type of ["keydown", "keyup", "keypress", "input", "paste", "copy", "cut", "wheel"]) {
      hostEl.addEventListener(type, (e) => e.stopPropagation());
    }
    rootEl.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (store.get().drawer) actions.setDrawer(false);
        else actions.setPeek(true);
      }
    });
    document.documentElement.appendChild(hostEl);
    // React gets its own element: it clears its container on first render,
    // which would otherwise wipe the fire canvas we add to .root.
    const appEl = document.createElement("div");
    appEl.className = "app";
    rootEl.appendChild(appEl);
    reactRoot = createRoot(appEl);
    reactRoot.render(<App store={store} actions={actions} bridge={bridge} />);
  }

  function unmount() {
    reactRoot?.unmount();
    hostEl?.remove();
    hostEl = rootEl = reactRoot = layer = null;
  }

  // ---- watching the real page ---------------------------------------------
  function startWatching() {
    stopWatching();
    signature = pageSignature();
    observer = new MutationObserver((records) => {
      if (records.every((r) => hostEl && (r.target === hostEl || hostEl.contains(r.target)))) return;
      clearTimeout(rebuildTimer);
      rebuildTimer = setTimeout(checkForNewStep, 700);
    });
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "hidden", "style", "aria-hidden", "open"] });
    urlTimer = setInterval(() => {
      if (location.href !== lastUrl) {
        lastUrl = location.href;
        checkForNewStep(true);
      }
    }, 600);
  }

  function stopWatching() {
    observer?.disconnect();
    observer = null;
    clearInterval(urlTimer);
    clearTimeout(rebuildTimer);
  }

  function checkForNewStep(force = false) {
    const s = store.get();
    if (!s.active || s.phase === "thinking" || s.phase === "streaming") return;
    const next = pageSignature();
    const same = similarity(signature, next);
    if (force || same < 0.55) {
      signature = next;
      if (settings.autoRebuild !== false) {
        toast("The page moved on — rebuilding.");
        actions.burn({ intent: "", fire: false });
      } else {
        toast("The page changed. Press rebuild to refresh this screen.", "warn");
      }
    }
  }

  function pageErrors() {
    const out = [];
    for (const el of document.querySelectorAll('[role="alert"],.error,.field-error,.invalid-feedback,[aria-invalid="true"] + *')) {
      if (el.closest(HOST_TAG)) continue;
      const r = el.getBoundingClientRect();
      const t = clean(el.textContent);
      if (r.width > 1 && r.height > 1 && t && t.length < 200) out.push(t);
    }
    return [...new Set(out)];
  }

  // ---- spotlight -----------------------------------------------------------
  function reveal(ref) {
    const el = bridge.element(ref);
    if (!el) return toast("That element is no longer on the page.", "warn");
    actions.setPeek(true);
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    const started = performance.now();
    cancelAnimationFrame(spotlightTimer);
    const follow = () => {
      const r = el.getBoundingClientRect();
      store.set({ spotlight: { left: r.left - 6, top: r.top - 6, width: r.width + 12, height: r.height + 12 } });
      if (performance.now() - started < 4000 && store.get().peek) spotlightTimer = requestAnimationFrame(follow);
      else store.set({ spotlight: null });
    };
    follow();
  }

  // ---- the main loop -------------------------------------------------------
  async function burn({ intent = "", fire = true, instant = false } = {}) {
    settings = { ...settings, ...((await host.settings?.()) ?? {}) };
    const useAI = !instant && settings.mode === "ai" && typeof host.streamPlan === "function";
    cancelStream?.();
    cancelStream = null;
    mount();
    lockScroll(true);

    const model = scanPage(registry);
    const instantPlan = planScreen(model, { intent });
    const version = store.get().version + 1;
    store.set({
      active: true,
      intent,
      model,
      version,
      peek: false,
      drawer: false,
      mode: useAI ? "ai" : "instant",
      modelLabel: settings.modelLabel || "Claude",
      phase: useAI ? "thinking" : "ready",
      response: useAI ? "" : instantPlan.program,
      startedAt: Date.now(),
    });
    // A new screen starts at the top, not wherever the last one was scrolled to.
    rootEl?.querySelector(".scroll")?.scrollTo({ top: 0 });

    // The reveal mask reads --burn from .root, so it works before React paints.
    const setBurn = (p) => rootEl?.style.setProperty("--burn", `${(p * 106).toFixed(1)}%`);
    let fireDone;
    if (fire && settings.fire !== false && rootEl) {
      rootEl.classList.remove("burnt", "leaving", "peek");
      setBurn(0);
      fireDone = playBurn(rootEl, setBurn).then(() => {
        setBurn(1);
        rootEl?.classList.add("burnt");
      });
    } else {
      rootEl?.classList.remove("leaving", "peek");
      setBurn(1);
      rootEl?.classList.add("burnt");
      fireDone = Promise.resolve();
    }

    if (useAI) {
      let text = "";
      let gotText = false;
      const fallback = (reason) => {
        if (store.get().version !== version) return;
        store.set({ phase: "ready", mode: "instant", response: instantPlan.program, version: version + 0.5 });
        toast(`${reason} Showing the instant rebuild instead.`, "warn", 6000);
      };
      cancelStream = host.streamPlan(
        { system, user: serializePage(model, { intent }) },
        {
          onText(delta) {
            if (store.get().version !== version) return;
            text += delta;
            if (!gotText && /root\s*=/.test(text)) gotText = true;
            if (gotText) store.set({ phase: "streaming", response: cleanProgram(text) });
          },
          onDone() {
            if (store.get().version !== version) return;
            cancelStream = null;
            const program = cleanProgram(text);
            if (!/root\s*=\s*Screen\(/.test(program)) return fallback("Claude's answer wasn't a screen.");
            store.set({ phase: "ready", response: program });
          },
          onError(message) {
            cancelStream = null;
            fallback(message || "Claude couldn't be reached.");
          },
        },
      );
    }

    await fireDone;
    startWatching();
  }

  function restore() {
    cancelStream?.();
    cancelStream = null;
    stopWatching();
    lockScroll(false);
    store.set({ active: false, phase: "idle", peek: false, drawer: false, spotlight: null });
    if (rootEl) {
      rootEl.classList.add("leaving");
      setTimeout(unmount, 260);
    }
    host.onRestore?.();
  }

  const actions = {
    burn,
    restore,
    reveal,
    layerRef: (el) => {
      layer = el;
      if (el && rootEl?.classList.contains("burnt")) el.style.setProperty("--burn", "106%");
    },
    setPeek(on) {
      store.set({ peek: on, spotlight: on ? store.get().spotlight : null });
      rootEl?.classList.toggle("peek", on);
      lockScroll(!on);
      if (on) {
        const back = (e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            actions.setPeek(false);
          }
        };
        document.addEventListener("keydown", back, { capture: true, once: true });
      }
    },
    setDrawer(on) {
      store.set({ drawer: on });
    },
    onAction(event) {
      const ref = event?.params?.ref;
      switch (event?.type) {
        case "Press": {
          const before = pageErrors();
          const res = bridge.press(String(ref));
          if (!res.ok) {
            toast(res.reason === "disabled" ? "That button is disabled on the page — something above still needs filling in." : "That control is no longer on the page.", "warn");
            return;
          }
          setTimeout(() => {
            const fresh = pageErrors().filter((t) => !before.includes(t));
            if (fresh.length) toast(`The page says: ${fresh[0]}`, "error", 6000);
          }, 650);
          return;
        }
        case "Reveal":
          return reveal(String(ref));
        case "open_url":
          if (event.params?.url) window.open(String(event.params.url), "_blank", "noopener");
          return;
        case "continue_conversation": {
          const goal = String(event.params?.message ?? event.humanFriendlyMessage ?? "").trim();
          return burn({ intent: goal, fire: false });
        }
        default:
          return undefined;
      }
    },
    onRenderErrors(errors) {
      if (errors?.length) console.debug("[Burn the Page] OpenUI render notes:", errors);
    },
  };

  return {
    burn,
    restore,
    isActive: () => store.get().active,
    /** For debugging: what the scanner saw and the program on screen. */
    inspect: () => ({ model: store.get().model, program: store.get().response, mode: store.get().mode }),
    toggle(opts) {
      return store.get().active ? restore() : burn(opts);
    },
  };
}
