import { loadSettings, saveSettings } from "../settings.js";

const $ = (id) => document.getElementById(id);

async function currentTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

function showError(text) {
  $("error").textContent = text;
  $("error").hidden = !text;
}

function renderMode(mode, hasKey) {
  $("mode-ai").setAttribute("aria-checked", String(mode === "ai"));
  $("mode-instant").setAttribute("aria-checked", String(mode === "instant"));
  const note = $("mode-note");
  if (mode === "ai" && !hasKey) note.innerHTML = '<a href="#" id="add-key">Add your Claude key</a> — instant until then';
  else note.textContent = mode === "ai" ? "Rebuilt by Claude + OpenUI" : "On-device, no AI calls";
  $("add-key")?.addEventListener("click", (e) => (e.preventDefault(), chrome.runtime.openOptionsPage()));
}

async function init() {
  const tab = await currentTab();
  const s = await loadSettings();
  renderMode(s.mode, !!s.apiKey);

  let origin = null;
  try {
    const u = new URL(tab.url);
    if (u.protocol.startsWith("http")) origin = u.origin;
  } catch {}
  if (origin) {
    $("origin").textContent = new URL(origin).hostname.replace(/^www\./, "");
    $("sticky").checked = s.sticky.includes(origin) && (await chrome.permissions.contains({ origins: [`${origin}/*`] }));
  } else {
    $("sticky").disabled = true;
    $("burn").disabled = true;
    showError("Chrome doesn't let extensions change this kind of page. Open a website first.");
  }

  const status = await chrome.runtime.sendMessage({ type: "btp:status", tabId: tab.id });
  if (status?.active) {
    $("burn").classList.add("restore");
    $("burn-label").textContent = "Restore the original page";
  }

  $("burn-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    showError("");
    const type = status?.active && !$("intent").value.trim() ? "btp:popup-restore" : "btp:popup-burn";
    const res = await chrome.runtime.sendMessage({ type, tabId: tab.id, intent: $("intent").value.trim() });
    if (res && res.ok === false) showError(res.error || "Couldn't burn this page.");
    else window.close();
  });

  for (const btn of document.querySelectorAll(".seg button")) {
    btn.addEventListener("click", async () => {
      await saveSettings({ mode: btn.dataset.mode });
      const fresh = await loadSettings();
      renderMode(fresh.mode, !!fresh.apiKey);
    });
  }

  $("sticky").addEventListener("change", async (e) => {
    const on = e.target.checked;
    if (on) {
      // Must be requested from this click: Chrome shows its own permission prompt.
      const granted = await chrome.permissions.request({ origins: [`${origin}/*`] });
      if (!granted) {
        e.target.checked = false;
        return;
      }
    }
    await chrome.runtime.sendMessage({ type: "btp:sticky", origin, on });
  });

  $("open-options").addEventListener("click", (e) => {
    e.preventDefault();
    chrome.runtime.openOptionsPage();
  });
  $("intent").focus();
}

init().catch((err) => showError(String(err?.message ?? err)));
