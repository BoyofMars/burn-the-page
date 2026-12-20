// Text helpers shared by the scanner, the heuristic planner and the serializer.
// Everything here is pure (no DOM) so it can be unit-tested in Node.

/** Collapse whitespace and trim. */
export function clean(text) {
  return String(text ?? "")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Clean and cap a string, adding an ellipsis when it was cut. */
export function clip(text, max = 120) {
  const t = clean(text);
  return t.length > max ? t.slice(0, max - 1).trimEnd() + "…" : t;
}

/** "billing_address-line1" -> "Billing address line 1" */
export function humanize(name) {
  const t = clean(
    String(name ?? "")
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .replace(/([a-zA-Z])(\d)/g, "$1 $2")
      .replace(/[_\-.[\]]+/g, " "),
  ).toLowerCase();
  return t ? t[0].toUpperCase() + t.slice(1) : "";
}

const CURRENCY = "(?:[$€£¥₦₹]|US\\$|USD|EUR|GBP|NGN|CAD|AUD|INR)";
const AMOUNT = "\\d{1,3}(?:[,\\s]\\d{3})*(?:\\.\\d{1,2})?|\\d+(?:\\.\\d{1,2})?";
export const PRICE_RE = new RegExp(`(?:${CURRENCY}\\s?(?:${AMOUNT}))|(?:(?:${AMOUNT})\\s?${CURRENCY})`, "i");

/** True when the text contains something that looks like money. */
export function hasPrice(text) {
  return PRICE_RE.test(String(text ?? ""));
}

/** Pull the first money-looking token out of a string. */
export function extractPrice(text) {
  const m = String(text ?? "").match(PRICE_RE);
  return m ? clean(m[0]) : null;
}

/** Parse "$1,234.50" -> 1234.5 (best effort, currency-agnostic). */
export function priceValue(text) {
  const p = extractPrice(text);
  if (!p) return null;
  const n = Number(p.replace(/[^\d.]/g, ""));
  return Number.isFinite(n) ? n : null;
}

const DATE_RE =
  /\b(?:\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}|\d{4}-\d{2}-\d{2}|(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*,?\s+\d{1,2}\s+[a-z]{3,9}|\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?:\s+\d{4})?|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}(?:,?\s+\d{4})?)\b/i;
export function hasDate(text) {
  return DATE_RE.test(String(text ?? ""));
}

// Phrases that usually mean "someone wants to sell you something extra".
const UPSELL_RE =
  /\b(insurance|protect(ion)?|upgrade|add[- ]?on|extras?|priority|premium|lounge|fast[- ]?track|carbon|offset|donat(e|ion)|tip|warranty|subscribe|subscription|newsletter|membership|loyalty|offers?|deals?|promo(tion)?s?|marketing|partners?|sponsored|recommended for you|hotel|car hire|rental|bundle|gift)\b/i;
export function looksLikeUpsell(text) {
  return UPSELL_RE.test(String(text ?? ""));
}

// Manipulative urgency / scarcity copy.
const URGENCY_RE =
  /(only \d+ (left|seats?|rooms?|tickets?)|selling fast|hurry|act now|limited time|ends (soon|in)|expires? in|(price|fare|seat|room|offer)s? (is |are )?(held|locked|reserved|guaranteed) for|\d+ (people|others) (are )?(looking|viewing|booked)|don'?t miss|last chance|\b\d{1,2}:\d{2}\b.*(left|remaining|held|reserved))/i;
export function looksLikeUrgency(text) {
  return URGENCY_RE.test(String(text ?? ""));
}

// "No thanks, I like paying full price" style opt-outs.
const CONFIRMSHAME_RE = /\bno,? thanks?\b.*\b(i|my)\b|\bi (don'?t|do not) (want|care|like)\b|\bi'?ll (risk|pay|take my chances)\b/i;
export function looksLikeConfirmshaming(text) {
  return CONFIRMSHAME_RE.test(String(text ?? ""));
}

// Words that usually mark the action that moves a task forward.
const PRIMARY_RE =
  /\b(continue|next|proceed|pay|purchase|buy|book|checkout|check out|place order|confirm|submit|send|apply|sign in|log ?in|sign up|register|search|find|save|finish|complete|start|get started|renew|request)\b/i;
const NAV_NOISE_RE =
  /\b(cookie|accept all|reject all|chat|help|feedback|share|print|language|menu|skip to|back to top|learn more|read more|see more|view all|close|dismiss|faq|contact|careers|about|privacy|terms|accessibility|sitemap)\b/i;

/** Score how much a button label sounds like "the thing you came here to press". */
export function primaryScore(label) {
  const t = String(label ?? "");
  let s = 0;
  if (PRIMARY_RE.test(t)) s += 5;
  if (/\b(pay|place order|book now|submit|confirm|continue to|complete)\b/i.test(t)) s += 2;
  if (looksLikeUpsell(t)) s -= 4;
  if (NAV_NOISE_RE.test(t)) s -= 4;
  if (looksLikeConfirmshaming(t)) s -= 6;
  return s;
}

export function looksLikeNavNoise(label) {
  return NAV_NOISE_RE.test(String(label ?? ""));
}

const STOP = new Set(
  "a an and the of to for in on at by with my me i is are be it this that from your you we our or as want need how do can".split(" "),
);
export function tokens(text) {
  return clean(text)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((w) => w && !STOP.has(w));
}

/** Loose relevance score of `text` for a free-text `query` (0 = unrelated). */
export function relevance(query, text) {
  const q = tokens(query);
  if (!q.length) return 0;
  const hay = tokens(text);
  if (!hay.length) return 0;
  let score = 0;
  for (const w of q) {
    let best = 0;
    for (const h of hay) {
      if (h === w) best = Math.max(best, 3);
      else if (h.startsWith(w) || w.startsWith(h)) best = Math.max(best, w.length > 3 && h.length > 3 ? 2 : 0);
      else if (w.length > 4 && h.includes(w.slice(0, 4))) best = Math.max(best, 1);
    }
    score += best;
  }
  return score / q.length;
}

/** JSON-style string literal, which OpenUI Lang accepts. */
export function str(value) {
  return JSON.stringify(clean(value));
}

/** Hostname without "www." for display. */
export function prettyHost(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}
