// Turns a PageModel into a compact, line-per-element text dump for the model.
// One line per control keeps token use low and makes refs easy to copy.
import { clip, prettyHost } from "./text.js";

const q = (s) => `"${String(s ?? "").replace(/"/g, "'")}"`;

function controlLine(c) {
  const bits = [c.id, c.kind];
  if (c.type && c.type !== c.kind && c.type !== "text") bits.push(`type=${c.type}`);
  bits.push(q(c.label || "(no label)"));
  if (c.required) bits.push("required");
  if (c.value) bits.push(`value=${q(c.value)}`);
  if (c.placeholder) bits.push(`placeholder=${q(c.placeholder)}`);
  if (c.options?.length) {
    const opts = c.options.slice(0, 24).map((o) => o.label);
    bits.push(`options=[${opts.join(" | ")}${c.options.length > 24 ? ` | …+${c.options.length - 24}` : ""}]`);
  }
  if (c.checked) bits.push("checked");
  if (c.disabled) bits.push("disabled");
  if (c.invalid) bits.push("invalid");
  if (c.href) bits.push(`href=${c.href}`);
  if (c.description) bits.push(`desc=${JSON.stringify(clip(c.description, 80))}`);
  if (c.origin) bits.push(`origin=${c.origin}`);
  if (c.kind === "button" || c.kind === "link") {
    if (c.prominence >= 3) bits.push("prominent");
    if (c.submit) bits.push("submit");
  }
  if (c.prechecked) bits.push(c.upsell ? "!PRECHECKED-PAID-ADDON" : "!PRECHECKED-OPT-IN");
  else if (c.upsell) bits.push("!upsell");
  if (c.confirmshaming) bits.push("!confirmshaming");
  if (c.region !== "main") bits.push(`@${c.region}`);
  if (c.context) bits.push(`«${clip(c.context, 50)}»`);
  return bits.join(" ");
}

/**
 * @param {object} model  PageModel from scanPage()
 * @param {object} [opts]
 * @param {string} [opts.intent]  What the person said they want to do.
 */
export function serializePage(model, { intent = "", maxControls = 300 } = {}) {
  const lines = [];
  lines.push(`URL: ${model.url}`);
  lines.push(`SITE: ${prettyHost(model.url)}`);
  lines.push(`TITLE: ${model.title}`);
  lines.push(`USER INTENT: ${intent ? intent : "(not given — infer the main task this page exists for)"}`);
  lines.push(
    `STATS: ${model.stats.elements} elements on the page, ${model.controls.length} visible controls, ${model.stats.hidden} hidden controls`,
  );
  if (model.headings.length) {
    lines.push("", "HEADINGS:");
    for (const h of model.headings) lines.push(`  h${h.level} ${q(h.text)}${h.region !== "main" ? ` @${h.region}` : ""}`);
  }
  lines.push("", "CONTROLS (ref kind label …):");
  const ordered = [...model.controls].sort((a, b) => (a.region === "main" ? 0 : 1) - (b.region === "main" ? 0 : 1));
  for (const c of ordered.slice(0, maxControls)) lines.push("  " + controlLine(c));
  if (model.controls.length > maxControls) lines.push(`  …${model.controls.length - maxControls} more controls omitted (mostly navigation)`);

  if (model.texts.length) {
    lines.push("", "TEXT (ref kind text) — use these refs for live facts:");
    for (const t of model.texts) lines.push(`  ${t.id} ${t.kind} ${q(t.text)}${t.region !== "main" ? ` @${t.region}` : ""}`);
  }
  if (model.content) {
    lines.push("", "MAIN CONTENT EXCERPT:", clip(model.content, 5000));
  }
  return lines.join("\n");
}
