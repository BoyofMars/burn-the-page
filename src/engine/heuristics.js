// Instant mode: a deterministic planner that turns a PageModel into an OpenUI
// Lang program without calling any model. It is the fallback when no API key
// is set (or the model call fails) and gives a useful screen in milliseconds.
//
// The output goes through exactly the same OpenUI renderer as Claude's output.
import {
  clean,
  clip,
  extractPrice,
  looksLikeNavNoise,
  looksLikeUpsell,
  prettyHost,
  relevance,
  str,
} from "./text.js";

const FIELD_KINDS = new Set(["text", "textarea", "select", "checkbox", "radio", "file", "editable"]);
const SIDE_REGIONS = new Set(["nav", "footer", "header", "aside", "cookie-banner", "popup", "other"]);
// Price summaries usually live in a sidebar, so prices may come from "aside" too.
const PRICE_SKIP_REGIONS = new Set(["nav", "footer", "header", "cookie-banner", "popup", "other"]);
const TOTAL_RE = /\b(total|amount due|to pay|grand total|you pay|balance)\b/i;
const HIDDEN_FEE_RE = /\b(convenience|service|booking|processing|admin(istration)?|handling|card|payment)\s+(fee|charge|surcharge)s?\b/i;
const MONEY_LABEL_RE = /\b(subtotal|fare|price|tax(es)?|fees?|charges?|cost|base)\b/i;
const BACK_RE = /^(back|previous|cancel|go back|edit)\b/i;
const NEWSLETTER_RE = /newsletter|subscribe|marketing|updates|offers|promo/i;
const GENERIC_HEADING_RE = /^(news|latest|alerts?|popular|featured|contact|about|follow us|related|more|help|resources|quick links|updates)\b/i;

/** Small helper that collects statements and hands out readable ids. */
function programBuilder() {
  const statements = [];
  const used = new Map();
  return {
    add(prefix, expr) {
      const n = (used.get(prefix) ?? 0) + 1;
      used.set(prefix, n);
      const id = `${prefix}${n}`;
      statements.push(`${id} = ${expr}`);
      return id;
    },
    toString(rootExpr) {
      return [`root = ${rootExpr}`, ...statements].join("\n");
    },
  };
}

/** "Email address * — we'll send your receipt here" → label + the helper text after the asterisk. */
function splitLabel(raw) {
  const text = clean(raw).replace(/\s*\(required\)/i, " *");
  const m = text.match(/^(.+?)\s*\*+\s*(?:[—–:-]+\s*)?(.*)$/);
  if (m && m[1].length >= 2 && m[2].length < 80) return { label: m[1], extra: m[2] };
  return { label: text.replace(/\s*\*+\s*$/, ""), extra: "" };
}

function fieldLabel(c) {
  let { label } = c.kind === "checkbox" ? { label: clean(c.label).replace(/\s*\*+\s*$/, "") } : splitLabel(c.label);
  if (c.kind === "checkbox") label = clip(label, 90);
  return clip(label || c.context || "Field", 70);
}

function hintFor(c) {
  const { extra } = c.kind === "checkbox" ? { extra: "" } : splitLabel(c.label);
  if (extra) return extra[0].toUpperCase() + extra.slice(1);
  if (c.placeholder && !/^(enter|type|your)\b/i.test(c.placeholder) && c.placeholder.length < 40) return `e.g. ${c.placeholder}`;
  if (c.type === "email") return "Where confirmations are sent";
  if (c.type === "tel") return "Include your country code";
  return "";
}

/** Pick the form (or modal) where the task actually happens. */
function pickWorkingSet(model) {
  const fields = model.controls.filter((c) => FIELD_KINDS.has(c.kind) && !SIDE_REGIONS.has(c.region));
  const dialogFields = fields.filter((c) => c.region === "dialog");
  // A modal with a real form (login, address) is usually the task.
  if (dialogFields.length >= 2) return { fields: dialogFields, region: "dialog" };
  const main = fields.filter((c) => c.region !== "dialog");
  if (main.length) return { fields: main, region: "main" };
  // Some pages put the form outside <main>; take it from there rather than show nothing.
  return { fields: model.controls.filter((c) => FIELD_KINDS.has(c.kind) && c.region === "other"), region: "other" };
}

function isSearchBox(c) {
  return c.type === "search" || /\bsearch\b/i.test(c.label);
}

function isNewsletter(c) {
  return (c.type === "email" || c.kind === "checkbox") && NEWSLETTER_RE.test(`${c.label} ${c.context}`) && !c.required;
}

function factLabel(text, price) {
  const label = clean(String(text).replace(price, "")).replace(/[:\-–—]+$/, "").trim();
  // A sentence ("We've charged $45.00 and emailed…") is not a label.
  if (label.split(/\s+/).length > 5) return /\b(charged|paid)\b/i.test(label) ? "Paid" : /\b(due|owe|pay)\b/i.test(label) ? "To pay" : "Amount";
  return clip(label || "Price", 28);
}

/**
 * @param {object} model PageModel
 * @param {{intent?: string}} [opts]
 * @returns {{ program: string, stats: object }}
 */
export function planScreen(model, { intent = "" } = {}) {
  const p = programBuilder();
  const children = [];
  const used = new Set(); // refs that made it onto the screen
  const stats = { fields: 0, traps: 0, burned: 0 };

  // ---- Progress ("Step 2 of 4") -------------------------------------------
  const step = (model.content || "").match(/\bstep\s+(\d+)\s*(?:of|\/)\s*(\d+)\b[\s:–-]*([A-Za-z][\w &]{2,30})?/i);
  if (step) {
    const [, cur, tot, label] = step;
    children.push(p.add("progress", `Progress(${Number(cur)}, ${Number(tot)}${label ? `, ${str(clip(label, 30))}` : ""})`));
  }

  // ---- Facts: totals and prices -------------------------------------------
  const priced = model.texts.filter((t) => t.kind === "price" && !PRICE_SKIP_REGIONS.has(t.region));
  const hiddenFees = priced.filter((t) => HIDDEN_FEE_RE.test(t.text));
  const plain = priced.filter((t) => !hiddenFees.includes(t) && !looksLikeUpsell(t.text) && t.text.length < 90);
  const facts = [];
  const total = [...plain].reverse().find((t) => TOTAL_RE.test(t.text));
  if (total) facts.push({ t: total, emphasis: true });
  for (const t of plain) {
    if (facts.length >= 3) break;
    if (t === total) continue;
    if (MONEY_LABEL_RE.test(t.text) && !facts.some((f) => f.t.text === t.text)) facts.push({ t, emphasis: false });
  }
  if (!facts.length && plain[0]) facts.push({ t: plain[0], emphasis: true });
  if (facts.length) {
    const ids = facts.map(({ t, emphasis }) => {
      used.add(t.id);
      const price = extractPrice(t.text) ?? "";
      return p.add("fact", `Fact(${str(factLabel(t.text, price))}, ${str(t.id)}${emphasis ? ", true" : ""})`);
    });
    children.push(p.add("facts", `Facts([${ids.join(", ")}])`));
  }

  // ---- Done? Confirmation pages: surface the reference number -------------
  const content = model.content || "";
  const refMatch =
    /\b(?:reference|confirmation|booking|order|application|case)\s*(?:number|no\.?|code|ref|id)?\s*(?:is|:|#)?\s*([A-Z0-9]{2,}(?:-[A-Z0-9]+)+|[A-Z]{2,}\d{4,}[A-Z0-9]*)\b/.exec(content);
  const doneHeading = model.headings.find(
    (h) => h.region === "main" && /\b(received|confirmed|thank you|success(ful)?|complete(d)?|booked|submitted|all set)\b/i.test(h.text),
  );
  const isDone = !!(refMatch && doneHeading);
  if (isDone) {
    children.push(p.add("done", `Note(${str(`${clip(doneHeading.text, 60)}. Keep your reference: ${refMatch[1]}.`)}, "success")`));
  }

  // ---- Errors the page is showing -----------------------------------------
  for (const t of model.texts.filter((t) => t.kind === "error").slice(0, 2)) {
    children.push(p.add("note", `Note(${str(clip(t.text, 160))}, "warning")`));
    used.add(t.id);
  }

  // ---- Dark patterns -------------------------------------------------------
  const traps = [];
  for (const c of model.controls) {
    if (c.kind === "checkbox" && c.prechecked && !SIDE_REGIONS.has(c.region)) {
      const price = extractPrice(c.label);
      traps.push(
        p.add(
          "trap",
          `Trap("prechecked", ${str(`“${clip(c.label, 70)}” was ticked for you${price ? ` — it adds ${price}` : ""}.`)}, ${str(c.id)})`,
        ),
      );
      used.add(c.id);
    }
  }
  for (const fee of hiddenFees.slice(0, 2)) {
    traps.push(p.add("trap", `Trap("hidden-fee", ${str(`“${clip(fee.text, 80)}” — this is already baked into the price.`)})`));
    used.add(fee.id);
  }
  const urgentAll = model.texts.filter((t) => t.kind === "urgency");
  const urgent = urgentAll[0];
  if (urgent) {
    const more = urgentAll.length - 1;
    const extra = more > 0 ? ` and ${more} more pressure ${more === 1 ? "line is" : "lines are"}` : " is";
    traps.push(p.add("trap", `Trap("urgency", ${str(`“${clip(urgent.text, 60)}”${extra} there to rush you. Take your time.`)})`));
    urgentAll.forEach((t) => used.add(t.id));
  }
  const shaming = model.controls.find((c) => c.confirmshaming);
  if (shaming) {
    traps.push(
      p.add("trap", `Trap("confirmshaming", ${str(`The opt-out is worded to guilt you (“${clip(shaming.label, 50)}”). Saying no is fine.`)})`),
    );
  }
  stats.traps = traps.length;

  // ---- The form ------------------------------------------------------------
  const { fields } = pickWorkingSet(model);
  const formFields = fields.filter(
    (c) =>
      !used.has(c.id) &&
      !isNewsletter(c) &&
      !(c.kind === "checkbox" && c.upsell && !c.required) &&
      !isSearchBox(c), // site search is portal furniture; portal mode handles it
  );

  const scoredActions = model.controls
    .filter((c) => (c.kind === "button" || c.kind === "link") && !c.disabled && c.label && !c.upsell && !c.confirmshaming)
    .filter((c) => !SIDE_REGIONS.has(c.region))
    .sort((a, b) => b.score - a.score);

  const isForm = formFields.length >= 1 && (formFields.length >= 2 || scoredActions[0]?.score >= 5);

  if (isForm) {
    // Group by the heading each field sits under, keeping page order.
    const groups = [];
    for (const c of formFields.slice(0, 40)) {
      const key = clean(c.context || "Details").replace(/\s*\*+\s*$/, "");
      let g = groups.find((x) => x.key === key);
      if (!g) groups.push((g = { key, fields: [] }));
      g.fields.push(c);
    }
    const requiredCount = formFields.filter((c) => c.required).length;
    const optional = [];
    for (const g of groups) {
      // When the page marks what is required, trust it: everything else folds away.
      const visible = requiredCount >= 2 ? g.fields.filter((c) => c.required) : g.fields;
      optional.push(...g.fields.filter((c) => !visible.includes(c)));
      if (!visible.length) continue;
      const ids = visible.map((c) => {
        used.add(c.id);
        const hint = hintFor(c);
        return p.add("field", `Field(${str(c.id)}, ${str(fieldLabel(c))}${hint ? `, ${str(hint)}` : ""})`);
      });
      children.push(p.add("section", `Section(${str(clip(g.key, 40))}, [${ids.join(", ")}])`));
    }
    if (traps.length) children.push(...traps);
    if (optional.length) {
      const ids = optional.slice(0, 20).map((c) => {
        used.add(c.id);
        return p.add("field", `Field(${str(c.id)}, ${str(fieldLabel(c))})`);
      });
      children.push(p.add("section", `Section("More details (optional)", [${ids.join(", ")}], true)`));
    }
    stats.fields = requiredCount >= 2 ? requiredCount : formFields.length;
    stats.optional = requiredCount >= 2 ? optional.length : 0;

    // Secure payment frames.
    for (const f of model.controls.filter((c) => c.kind === "frame" && c.region === "main").slice(0, 3)) {
      if (/pay|card|secure|stripe|adyen|braintree|checkout/i.test(`${f.origin} ${f.label}`)) {
        children.push(p.add("secure", `Secure(${str(f.id)}, ${str(f.label)})`));
        used.add(f.id);
      }
    }

    // Primary action, then a quiet "back" if there is one.
    const primary = scoredActions.find((c) => c.score >= 3 && !BACK_RE.test(c.label)) ?? scoredActions[0];
    if (primary) {
      used.add(primary.id);
      children.push(p.add("cta", `Button(${str(clip(primary.label, 40))}, @Press(${str(primary.id)}), "primary")`));
      const back = scoredActions.find((c) => BACK_RE.test(c.label) && c.id !== primary.id);
      if (back) {
        used.add(back.id);
        children.push(p.add("back", `Button(${str(clip(back.label, 30))}, @Press(${str(back.id)}), "quiet")`));
      }
    }
  } else {
    // ---- Portal mode: a page of links. Show the few that matter. ----------
    if (traps.length) children.push(...traps);
    const pageHeading = model.headings.find((h) => h.level === 1)?.text;
    // Site search (prefer the big one in the page body) and its own button.
    const searches = model.controls.filter((c) => isSearchBox(c) && c.kind === "text");
    const search = searches.find((c) => c.region === "main") ?? searches[0];
    const at = search ? model.controls.indexOf(search) : -1;
    const go = search
      ? model.controls.slice(at + 1, at + 6).find((c) => c.kind === "button" && c.region === search.region && /search|go|find/i.test(c.label))
      : null;
    const candidates = model.controls.filter(
      (c) =>
        c !== go &&
        (c.kind === "link" || c.kind === "button") &&
        c.label &&
        c.label.length > 2 &&
        !looksLikeNavNoise(c.label) &&
        !["cookie-banner", "popup", "other"].includes(c.region),
    );
    const seen = new Set();
    const ranked = candidates
      .map((c) => {
        const text = `${c.label} ${c.description ?? ""} ${c.context} ${c.href ?? ""}`;
        let s = intent ? relevance(intent, text) * 4 : 0;
        s += (c.prominence ?? 0) * 0.5 + (c.region === "main" ? 1 : c.region === "nav" ? 0.4 : -1);
        if (c.label.length > 12) s += 0.5; // descriptive links ("Renew a driving permit") beat "Go"
        return { c, s };
      })
      .filter(({ c }) => {
        const key = c.label.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .sort((a, b) => b.s - a.s);
    // With a goal, keep only links close to the best match: one strong answer beats six weak ones.
    const best = ranked[0]?.s ?? 0;
    const top = isDone
      ? ranked.filter((r) => r.c.region === "main").slice(0, 3) // finished: just the way out
      : (intent ? ranked.filter((r) => r.s > 1.5 && r.s >= best * 0.6) : ranked).slice(0, 6);
    let searchSection = null;
    if (search && !isDone) {
      used.add(search.id);
      const items = [p.add("field", `Field(${str(search.id)}, "Search this site")`)];
      if (go) {
        used.add(go.id);
        items.push(p.add("btn", `Button(${str(clip(go.label, 24) || "Search")}, @Press(${str(go.id)}), "secondary")`));
      }
      searchSection = p.add("section", `Section(${str(intent ? "Not it? Search instead" : "Find it")}, [${items.join(", ")}])`);
      // With a goal, the matching links come first; without one, search leads.
      if (!intent) children.push(searchSection);
    }
    if (top.length) {
      const ids = top.map(({ c }) => {
        used.add(c.id);
        const ctxOk = c.context && c.context !== c.label && c.context !== pageHeading && c.context !== model.title;
        const desc = c.description || (ctxOk ? c.context : "");
        return p.add("link", `Link(${str(c.id)}, ${str(clip(c.label, 60))}${desc ? `, ${str(clip(desc, 80))}` : ""})`);
      });
      children.push(p.add("links", `Links([${ids.join(", ")}])`));
    } else if (intent) {
      children.push(p.add("note", `Note(${str(`Nothing on this page clearly matches “${clip(intent, 40)}”. Try different words or search the site.`)}, "muted")`));
    }
    if (intent && searchSection) children.push(searchSection);
    // Follow-up goals: the next most likely tasks, phrased as things to do.
    const shownIds = new Set(top.map(({ c }) => c.id));
    const linkPrompts = ranked
      .filter(({ c }) => !shownIds.has(c.id) && c.region === "main" && c.label.length > 8)
      .map(({ c }) => clip(c.label.split(/\s[–—-]\s/)[0], 40));
    const headingPrompts = model.headings
      .filter((h) => h.level <= 3 && h.region === "main" && h.text.length < 40 && !GENERIC_HEADING_RE.test(h.text))
      .map((h) => h.text);
    const prompts = [...(intent || linkPrompts.length < 2 ? headingPrompts : []), ...linkPrompts]
      .filter((t, i, a) => a.indexOf(t) === i && t.toLowerCase() !== (intent || "").toLowerCase())
      .slice(0, 4);
    if (prompts.length >= 2 && !isDone) children.push(p.add("suggest", `Suggest([${prompts.map(str).join(", ")}])`));
  }

  // ---- Title and summary ---------------------------------------------------
  const h1 = model.headings.find((h) => h.level === 1 && h.region === "main") ?? model.headings.find((h) => h.region === "main");
  const title = clip(intent ? intent[0].toUpperCase() + intent.slice(1) : h1?.text || model.title || prettyHost(model.url), 60);
  stats.burned = Math.max(0, model.controls.length + model.texts.length - used.size);
  const parts = [];
  if (isForm) {
    parts.push(`${stats.fields} ${stats.fields === 1 ? "thing" : "things"} to fill in`);
    if (stats.optional) parts.push(`${stats.optional} optional, folded away`);
  }
  else if (isDone) parts.push("You're done — here's what to keep");
  else parts.push("The links that matter, nothing else");
  if (stats.traps) parts.push(`${stats.traps} ${stats.traps === 1 ? "trap" : "traps"} flagged`);
  const summary = `${parts.join(" · ")}. Everything here is wired to the real page.`;

  const program = p.toString(`Screen(${str(title)}, ${str(summary)}, [${children.join(", ")}])`);
  return { program, stats, used: [...used] };
}
