import { loadSettings, saveSettings } from "../settings.js";

const $ = (id) => document.getElementById(id);
let savedTimer;

function flashSaved() {
  $("saved").textContent = "Saved";
  clearTimeout(savedTimer);
  savedTimer = setTimeout(() => ($("saved").textContent = ""), 1400);
}

async function init() {
  const s = await loadSettings();
  $("apiKey").value = s.apiKey;
  $("model").value = s.model;
  $("effort").value = s.effort;
  $("fire").checked = s.fire;
  $("autoRebuild").checked = s.autoRebuild;
  $("modeAi").checked = s.mode === "ai";

  $("apiKey").addEventListener("change", async (e) => {
    await saveSettings({ apiKey: e.target.value.trim() });
    flashSaved();
  });
  for (const id of ["model", "effort"]) {
    $(id).addEventListener("change", async (e) => {
      await saveSettings({ [id]: e.target.value });
      flashSaved();
    });
  }
  for (const id of ["fire", "autoRebuild"]) {
    $(id).addEventListener("change", async (e) => {
      await saveSettings({ [id]: e.target.checked });
      flashSaved();
    });
  }
  $("modeAi").addEventListener("change", async (e) => {
    await saveSettings({ mode: e.target.checked ? "ai" : "instant" });
    flashSaved();
  });
  $("reveal").addEventListener("click", () => {
    const show = $("apiKey").type === "password";
    $("apiKey").type = show ? "text" : "password";
    $("reveal").textContent = show ? "Hide" : "Show";
  });
  $("test").addEventListener("click", async () => {
    const out = $("test-result");
    out.className = "muted";
    out.textContent = "Checking…";
    const apiKey = $("apiKey").value.trim();
    await saveSettings({ apiKey });
    const res = await chrome.runtime.sendMessage({ type: "btp:test", apiKey, model: $("model").value });
    out.className = res.ok ? "ok" : "bad";
    out.textContent = res.ok ? `Connected · ${res.model} is ready` : res.error;
  });
}

init();
