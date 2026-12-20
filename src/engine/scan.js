// The scanner reads a live page and produces a compact, model-friendly
// PageModel: every visible control (with a plain-language label, its state and
// where it sits on the page), the text that matters (prices, alerts, urgency
// copy) and a short excerpt of the main content.
//
// It never changes the page. Elements are remembered in the registry so the
// rebuilt UI can drive them later.
import {
  clean,
  clip,
  humanize,
  hasPrice,
  looksLikeUpsell,
  looksLikeUrgency,
  looksLikeConfirmshaming,
  primaryScore,
} from "./text.js";

export const HOST_TAG = "burn-the-page-root";

const CONTROL_SELECTOR = [
  "input",
  "select",
  "textarea",
  "button",
  "a[href]",
  "summary",
  "iframe",
  '[contenteditable="true"]',
  '[role="button"]',
  '[role="link"]',
  '[role="checkbox"]',
  '[role="switch"]',
  '[role="radio"]',
  '[role="tab"]',
  '[role="menuitem"]',
  '[role="combobox"]',
].join(",");

const HEADING_SELECTOR = 'h1,h2,h3,h4,h5,h6,legend,[role="heading"]';
const TEXT_INPUT_TYPES = new Set([
  "text", "email", "tel", "number", "password", "url", "search", "date", "time",
  "datetime-local", "month", "week", "color", "range",
]);

const MAX_CONTROLS = 400;
const MAX_TEXTS = 90;
const MAX_CONTENT = 6000;

/** Every element in document order, descending into open shadow roots. */
function deepElements(root, out = []) {
  for (const el of root.querySelectorAll("*")) {
    if (el.localName === HOST_TAG || el.closest("[data-btp-ignore]")) continue;
    out.push(el);
    if (el.shadowRoot) deepElements(el.shadowRoot, out);
  }
  return out;
}

function isRendered(el, { ignoreOpacity = false } = {}) {
  if (el.closest?.(HOST_TAG)) return false;
  if (el.closest?.('[aria-hidden="true"]') && !el.closest?.("dialog[open]")) return false;
  if (typeof el.checkVisibility === "function") {
    if (
      !el.checkVisibility({
        visibilityProperty: true,
        checkVisibilityCSS: true,
        opacityProperty: !ignoreOpacity,
        checkOpacity: !ignoreOpacity,
      })
    )
      return false;
  }
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return false;
  // Off-screen honeypots and "sr-only" tricks.
  const docW = Math.max(document.documentElement.scrollWidth, innerWidth);
  if (r.right < -50 || r.left > docW + 50 || r.bottom + scrollY < -50) return false;
  return true;
}

function textOf(el) {
  if (!el) return "";
  return clean(el.innerText ?? el.textContent ?? "");
}

/** Visible text of a label element, without the text of controls nested in it. */
function labelText(label) {
  const clone = label.cloneNode(true);
  clone.querySelectorAll("input,select,textarea,button,[aria-hidden='true'],.sr-only,.visually-hidden").forEach((n) => n.remove());
  return clean(clone.textContent);
}

function byIds(ids, rootNode) {
  return ids
    .split(/\s+/)
    .map((id) => (rootNode.getElementById ? rootNode.getElementById(id) : document.getElementById(id)))
    .filter(Boolean)
    .map((n) => clean(n.textContent))
    .join(" ");
}

function cardLines(el) {
  const raw = el.innerText;
  if (!raw || raw.length > 400) return [];
  return raw.split(/\n+/).map(clean).filter(Boolean);
}

function labelFor(el, kind) {
  const rootNode = el.getRootNode?.() ?? document;
  const labelledby = el.getAttribute("aria-labelledby");
  if (labelledby) {
    const t = byIds(labelledby, rootNode);
    if (t) return t;
  }
  const aria = clean(el.getAttribute("aria-label"));
  if (aria) return aria;

  if (kind === "button" || kind === "link") {
    // Card links ("Renew a permit" + a line of description) are labelled by their first line.
    const lines = cardLines(el);
    if (lines.length >= 2 && lines[0].length >= 4) return lines[0];
    const t = textOf(el) || clean(el.value) || clean(el.title) || clean(el.querySelector?.("img[alt]")?.alt);
    if (t) return t;
  }
  if (el.labels?.length) {
    const t = [...el.labels].map(labelText).filter(Boolean).join(" ");
    if (t) return t;
  }
  const wrap = el.closest?.("label");
  if (wrap) {
    const t = labelText(wrap);
    if (t) return t;
  }
  const ph = clean(el.getAttribute("placeholder"));
  if (ph) return ph;
  const title = clean(el.getAttribute("title"));
  if (title) return title;
  // A short text right before the control often acts as its label.
  const prev = el.previousElementSibling;
  if (prev && !prev.matches(CONTROL_SELECTOR)) {
    const t = textOf(prev);
    if (t && t.length <= 60) return t;
  }
  const name = humanize(el.getAttribute("name") || el.id);
  if (name) return name;
  return kind === "frame" ? "Embedded field" : "";
}

function kindOf(el) {
  const tag = el.localName;
  const role = el.getAttribute("role");
  if (tag === "input") {
    const type = (el.getAttribute("type") || "text").toLowerCase();
    if (type === "hidden") return null;
    if (type === "checkbox") return "checkbox";
    if (type === "radio") return "radio";
    if (type === "file") return "file";
    if (["submit", "button", "reset", "image"].includes(type)) return "button";
    return TEXT_INPUT_TYPES.has(type) ? "text" : "text";
  }
  if (tag === "select") return "select";
  if (tag === "textarea") return "textarea";
  if (tag === "button" || tag === "summary") return "button";
  if (tag === "a") return "link";
  if (tag === "iframe") return "frame";
  if (el.isContentEditable) return "editable";
  if (role === "checkbox" || role === "switch") return "checkbox";
  if (role === "radio") return "radio";
  if (role === "link") return "link";
  if (role) return "button";
  return null;
}

const REGION_SELECTOR =
  'header,nav,footer,aside,dialog,[role="banner"],[role="navigation"],[role="contentinfo"],[role="complementary"],[role="dialog"],[role="alertdialog"],[aria-modal="true"]';

const COOKIE_RE = /cookie|consent|gdpr|onetrust/i;
const OPT_IN_RE = /\b(newsletter|e-?newsletter|marketing|offers|promotions?|partners?|updates about|create (an|a|my) .{0,20}account|sign me up|join our|share my (data|details))\b/i;
const POPUP_RE = /\b(survey|feedback|rate (us|our|this)|how (would|did) you rate|newsletter|subscribe|sign up for (our|email)|don'?t miss out|spin the wheel)\b/i;

function regionOf(el) {
  // Cookie banners are usually plain divs: spot them by id/class/label on a close ancestor.
  for (let n = el, i = 0; n && n.nodeType === 1 && i < 8; n = n.parentElement, i++) {
    const cls = typeof n.className === "string" ? n.className : "";
    if (COOKIE_RE.test(`${n.id} ${cls} ${n.getAttribute("aria-label") || ""}`)) return "cookie-banner";
  }
  const r = el.closest?.(REGION_SELECTOR);
  if (!r) {
    // Pages with a <main> keep their task inside it; promo bars and chat bubbles live outside.
    const main = el.ownerDocument?.querySelector('main,[role="main"]');
    return main && !main.contains(el) ? "other" : "main";
  }
  let region = landmarkCache.get(r);
  if (!region) landmarkCache.set(r, (region = landmarkKind(r)));
  return region;
}

// Per-scan cache: landmark text is read once per scan, not once per control.
let landmarkCache = new WeakMap();

function landmarkKind(r) {
  const tag = r.localName;
  const role = r.getAttribute("role");
  const isNavLike = tag === "footer" || tag === "nav" || role === "contentinfo" || role === "navigation";
  const text = isNavLike ? "" : textOf(r);
  if (text && text.length < 600 && /\bcookies?\b/i.test(text)) return "cookie-banner";
  if (tag === "dialog" || role === "dialog" || role === "alertdialog" || r.getAttribute("aria-modal") === "true") {
    // Survey and newsletter pop-ups are interruptions, not the task.
    if (POPUP_RE.test(text.slice(0, 400))) return "popup";
    return "dialog";
  }
  if (tag === "header" || role === "banner") return "header";
  if (tag === "nav" || role === "navigation") return "nav";
  if (tag === "footer" || role === "contentinfo") return "footer";
  return "aside";
}

function parseColor(c) {
  const m = String(c).match(/rgba?\(([^)]+)\)/);
  if (!m) return null;
  const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
  return { r, g, b, a };
}

/** How visually loud a button is: filled, saturated, big, bold. */
function prominence(el) {
  const cs = getComputedStyle(el);
  const rect = el.getBoundingClientRect();
  let s = 0;
  const bg = parseColor(cs.backgroundColor);
  if (bg && bg.a > 0.5) {
    const max = Math.max(bg.r, bg.g, bg.b);
    const min = Math.min(bg.r, bg.g, bg.b);
    if (max - min > 60) s += 2; // saturated fill
    else if (max < 90) s += 1; // dark fill
  }
  if (Number(cs.fontWeight) >= 600) s += 1;
  const area = rect.width * rect.height;
  if (area > 5000) s += 1;
  if (area > 12000) s += 1;
  if (area < 900) s -= 1;
  return s;
}

function optionsOf(select) {
  return [...select.options].slice(0, 80).map((o) => ({
    value: o.value,
    label: clean(o.label || o.textContent) || o.value,
    disabled: o.disabled,
  }));
}

/**
 * Scan the document. Returns a PageModel. Pass the same registry on every scan
 * so element ids stay stable as the page changes.
 */
export function scanPage(registry, doc = document) {
  landmarkCache = new WeakMap();
  const all = deepElements(doc);
  const live = new Set();
  const controls = [];
  const headings = [];
  const radioGroups = new Map(); // key -> control
  let currentHeading = clean(doc.title);
  let hiddenCount = 0;

  for (const el of all) {
    if (el.matches(HEADING_SELECTOR)) {
      if (isRendered(el)) {
        const t = clip(textOf(el), 120);
        if (t) {
          currentHeading = t;
          const level = el.localName === "legend" ? 4 : Number(el.localName[1]) || Number(el.getAttribute("aria-level")) || 3;
          if (headings.length < 40) headings.push({ level, text: t, region: regionOf(el) });
        }
      }
      continue;
    }
    if (!el.matches(CONTROL_SELECTOR)) continue;
    const kind = kindOf(el);
    if (!kind) continue;
    // Real checkboxes/radios are often visually hidden behind a styled label.
    const visible =
      kind === "checkbox" || kind === "radio"
        ? isRendered(el, { ignoreOpacity: true }) || [...(el.labels ?? [])].some((l) => isRendered(l))
        : isRendered(el);
    if (!visible) {
      hiddenCount++;
      continue;
    }
    // Skip links/buttons nested inside another control we already captured.
    if ((kind === "link" || kind === "button") && el.parentElement?.closest("button,a[href]")) continue;
    if (controls.length >= MAX_CONTROLS) break;

    const legend = el.closest("fieldset")?.querySelector(":scope > legend");
    const context = clip(legend ? textOf(legend) : currentHeading, 80);
    const region = regionOf(el);
    const form = el.form || el.closest("form");

    if (kind === "radio") {
      const name = el.getAttribute("name") || el.closest('[role="radiogroup"]')?.id || context;
      const key = `${form ? [...doc.forms].indexOf(form) : "x"}:${name}`;
      let group = radioGroups.get(key);
      if (!group) {
        const groupEl = el.closest('[role="radiogroup"]') || el.closest("fieldset");
        const groupLabel =
          (groupEl && (clean(groupEl.getAttribute("aria-label")) || (legend && textOf(legend)))) || context || humanize(name);
        const id = registry.idFor(el, "e");
        group = {
          id,
          kind: "radio",
          label: clip(groupLabel, 100),
          context,
          region,
          inForm: !!form,
          required: el.required,
          options: [],
          els: [],
        };
        radioGroups.set(key, group);
        controls.push(group);
        live.add(id);
      }
      group.els.push(el);
      group.options.push({ value: el.value || String(group.options.length), label: clip(labelFor(el, kind), 100) || el.value });
      if (el.checked || el.getAttribute("aria-checked") === "true") group.value = el.value || String(group.options.length - 1);
      registry.set(group.id, { kind: "radio", el: group.els[0], els: group.els, options: group.options });
      continue;
    }

    const id = registry.idFor(el, kind === "frame" ? "f" : "e");
    live.add(id);
    registry.set(id, { kind, el });
    const label = clip(labelFor(el, kind), 140);
    const c = { id, kind, label, context, region, inForm: !!form };

    if (kind === "text" || kind === "textarea" || kind === "select" || kind === "editable") {
      c.type = kind === "text" ? (el.getAttribute("type") || "text").toLowerCase() : kind;
      c.value = kind === "editable" ? clip(textOf(el), 80) : clip(el.value ?? "", 80);
      if (c.type === "password" && c.value) c.value = "••••";
      c.required = !!el.required || el.getAttribute("aria-required") === "true";
      const ph = clean(el.getAttribute("placeholder"));
      if (ph && ph !== label) c.placeholder = clip(ph, 60);
      if (kind === "select") c.options = optionsOf(el);
      if (el.getAttribute("aria-invalid") === "true") c.invalid = true;
    } else if (kind === "checkbox") {
      c.checked = el.checked ?? el.getAttribute("aria-checked") === "true";
      c.required = !!el.required;
      const text = `${label} ${context}`;
      c.upsell = looksLikeUpsell(text) || hasPrice(label);
      // Ticked-for-you boxes: paid add-ons, but also marketing opt-ins and sneaky sign-ups.
      if (c.checked && !c.required && (c.upsell || OPT_IN_RE.test(label))) c.prechecked = true;
    } else if (kind === "button" || kind === "link") {
      c.disabled = !!el.disabled || el.getAttribute("aria-disabled") === "true";
      const lines = cardLines(el);
      if (lines.length >= 2 && lines[0] === label) c.description = clip(lines.slice(1).join(" · "), 100);
      if (kind === "link") {
        const href = el.getAttribute("href") || "";
        if (href.startsWith("#") || href.startsWith("javascript:")) c.href = href.slice(0, 40);
        else {
          try {
            const u = new URL(href, location.href);
            c.href = u.origin === location.origin ? u.pathname + u.search : u.hostname + u.pathname;
          } catch {
            c.href = href.slice(0, 60);
          }
        }
      }
      c.submit = el.type === "submit" || (el.localName === "button" && !el.getAttribute("type") && !!form);
      c.prominence = prominence(el) + (c.submit ? 2 : 0) + (form ? 1 : 0);
      c.score = primaryScore(label) + c.prominence + (region === "main" ? 1 : -3);
      if (looksLikeConfirmshaming(label)) c.confirmshaming = true;
      if (looksLikeUpsell(label)) c.upsell = true;
    } else if (kind === "file") {
      c.required = !!el.required;
      c.accept = el.getAttribute("accept") || undefined;
    } else if (kind === "frame") {
      let origin = "";
      try {
        origin = new URL(el.src, location.href).hostname;
      } catch {}
      c.origin = origin;
      c.label = clip(clean(el.title) || clean(el.getAttribute("aria-label")) || context || "Embedded field", 80);
    }
    controls.push(c);
  }

  const texts = scanTexts(registry, doc, live);
  registry.retain(live);

  const main = doc.querySelector('main,[role="main"]') || doc.body;
  const content = clip(main?.innerText ?? "", MAX_CONTENT);

  return {
    url: location.href,
    title: clean(doc.title),
    lang: doc.documentElement.lang || "",
    headings,
    controls,
    texts,
    content,
    stats: {
      elements: all.length,
      controls: controls.length,
      hidden: hiddenCount,
      texts: texts.length,
    },
  };
}

/** Prices, alerts, urgency copy — the text a person actually needs to see. */
function scanTexts(registry, doc, live) {
  const texts = [];
  const seen = new Set();
  const push = (el, kind, text) => {
    if (seen.has(el) || texts.length >= MAX_TEXTS) return;
    seen.add(el);
    const id = registry.idFor(el, "t");
    live.add(id);
    registry.set(id, { kind: "text-block", el });
    texts.push({ id, kind, text: clip(text, 140), region: regionOf(el) });
  };

  // Alerts and status messages first: errors matter most.
  for (const el of doc.querySelectorAll('[role="alert"],[role="status"],[aria-live="assertive"],.error,.alert,.warning,.notice')) {
    if (el.closest(HOST_TAG) || !isRendered(el)) continue;
    const t = textOf(el);
    if (t && t.length <= 300) push(el, /error|invalid|required|fail/i.test(t) || el.matches(".error") ? "error" : "alert", t);
  }

  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const raw = node.nodeValue;
    if (!raw || raw.trim().length < 2) continue;
    const el = node.parentElement;
    if (!el || el.closest(`script,style,noscript,${HOST_TAG}`)) continue;
    const t = clean(raw);
    const isPrice = hasPrice(t) && t.length <= 60;
    const isUrgent = looksLikeUrgency(textOf(el.closest("p,div,span,li,section") ?? el));
    if (!isPrice && !isUrgent) continue;
    if (el.closest("button,a[href],label,option,select")) continue; // already part of a control's label
    if (!isRendered(el)) continue;
    if (isPrice) {
      // Describe the value with its row ("Total  $451.20") so it makes sense alone.
      let row = el;
      for (let i = 0; i < 3 && row.parentElement; i++) {
        const up = row.parentElement;
        const ut = textOf(up);
        if (ut.length > 120) break;
        row = up;
        if (ut.length > t.length + 2) break;
      }
      push(el, "price", textOf(row) || t);
    } else {
      const holder = el.closest("p,li,div,span,section") ?? el;
      push(holder, "urgency", textOf(holder));
    }
  }
  return texts;
}

/** Cheap structural fingerprint used to notice when a page moves to a new step. */
export function pageSignature(doc = document) {
  const parts = [];
  for (const el of doc.querySelectorAll("input:not([type=hidden]),select,textarea,button,h1,h2")) {
    if (el.closest(HOST_TAG)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    parts.push(`${el.localName}:${el.getAttribute("name") || ""}:${clean(el.textContent).slice(0, 24)}`);
    if (parts.length > 300) break;
  }
  return parts;
}

/** Jaccard similarity of two signatures (1 = identical). */
export function similarity(a, b) {
  const A = new Set(a);
  const B = new Set(b);
  if (!A.size && !B.size) return 1;
  let inter = 0;
  for (const x of A) if (B.has(x)) inter++;
  return inter / (A.size + B.size - inter);
}
