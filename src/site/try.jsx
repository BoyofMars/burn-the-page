// Demo harness for the website: the exact same burner the extension injects,
// running in the page so anyone can try it without installing anything.
// It runs in instant mode (no API key in the browser, no AI calls).
import { createBurner } from "../ui/controller.jsx";

// Like the extension's "Keep burning on this site": once you burn a demo page,
// the next demo page you open (same tab) burns itself too, until you restore.
const STICKY = "btp-demo-sticky";
const embedded = window.top !== window; // the live preview on the landing page
const sticky = {
  get: () => {
    if (embedded) return false;
    try {
      return sessionStorage.getItem(STICKY) === "1";
    } catch {
      return false;
    }
  },
  set: (on) => {
    if (embedded) return;
    try {
      on ? sessionStorage.setItem(STICKY, "1") : sessionStorage.removeItem(STICKY);
    } catch {
      /* storage blocked: sticky mode just stays off */
    }
  },
};

const burner = createBurner({
  settings: async () => ({ mode: "instant", fire: true, autoRebuild: true }),
  onRestore: () => {
    button.hidden = false;
    sticky.set(false);
  },
});

const button = document.createElement("button");
button.type = "button";
button.className = "btp-try";
button.setAttribute("data-btp-ignore", "");
button.innerHTML =
  '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.2c.6 2.7-.6 4.4-2 6-1.5 1.7-3.3 3.5-3.3 6.4A5.3 5.3 0 0 0 12 20c3 0 5.4-2.3 5.4-5.4 0-2.1-1-3.7-2-4.9-.2 1.3-.9 2.3-1.9 2.8.4-3.4-.4-7.6-1.5-10.3Z"/></svg><span>Burn this page</span>';
button.title = "Burn this page (Alt+Shift+B)";
const style = document.createElement("style");
style.textContent = `
.btp-try { position: fixed; right: 20px; bottom: 20px; z-index: 2147483646; display: inline-flex; align-items: center; gap: 8px;
  height: 50px; padding: 0 20px; border: 0; border-radius: 999px; cursor: pointer; font: 700 15px/1 system-ui, -apple-system, "Segoe UI", sans-serif;
  color: #1a0b03; background: linear-gradient(135deg, #ffb547 0%, #ff7a2f 45%, #ff4a1c 100%);
  box-shadow: 0 16px 36px -12px rgba(255, 90, 30, .9), 0 0 0 6px rgba(255, 106, 43, .15); animation: btp-bob 2.4s ease-in-out infinite; }
.btp-try:hover { transform: translateY(-2px); }
.btp-try[hidden] { display: none; }
@keyframes btp-bob { 50% { box-shadow: 0 16px 36px -12px rgba(255, 90, 30, .9), 0 0 0 12px rgba(255, 106, 43, .06); } }
`;
document.head.appendChild(style);
document.body.appendChild(button);

const extensionHere = () => document.documentElement.hasAttribute("data-btp-extension");
// When the real extension has been used on this page, it owns burning.
new MutationObserver(() => extensionHere() && (button.hidden = true)).observe(document.documentElement, {
  attributes: true,
  attributeFilter: ["data-btp-extension"],
});

const go = (opts = {}) => {
  if (extensionHere()) return;
  button.hidden = true;
  sticky.set(true);
  burner.burn(opts);
};
button.addEventListener("click", () => go());
addEventListener("keydown", (e) => {
  if (e.altKey && e.shiftKey && e.code === "KeyB") {
    e.preventDefault();
    burner.isActive() ? burner.restore() : go();
  }
});
if (new URLSearchParams(location.search).has("burn")) setTimeout(() => go(), 400);
// Arriving from a burned page: burn straight away, without replaying the fire.
else if (sticky.get()) setTimeout(() => go({ fire: false }), 150);
window.burnThePage = burner;
