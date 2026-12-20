import { test } from "node:test";
import assert from "node:assert/strict";
import {
  clip,
  extractPrice,
  hasPrice,
  humanize,
  looksLikeConfirmshaming,
  looksLikeUpsell,
  looksLikeUrgency,
  primaryScore,
  priceValue,
  relevance,
  str,
} from "../src/engine/text.js";

test("humanize turns field names into labels", () => {
  assert.equal(humanize("billing_address-line1"), "Billing address line 1");
  assert.equal(humanize("firstName"), "First name");
});

test("clip trims long text with an ellipsis", () => {
  assert.equal(clip("  a   b  "), "a b");
  assert.equal(clip("abcdefghij", 5), "abcd…");
});

test("prices in several currencies are detected", () => {
  for (const s of ["$451.20", "€ 1,299", "£39", "₦45,000", "120 USD", "US$ 9.99"]) assert.ok(hasPrice(s), s);
  assert.ok(!hasPrice("Flight SC 1234"));
  assert.equal(extractPrice("Total: $1,234.50 incl. tax"), "$1,234.50");
  assert.equal(priceValue("Total: $1,234.50"), 1234.5);
});

test("dark-pattern copy is recognised", () => {
  assert.ok(looksLikeUpsell("Add Travel Insurance (+$39.00)"));
  assert.ok(looksLikeUrgency("Prices held for 04:59"));
  assert.ok(looksLikeUrgency("Only 2 seats left at this price!"));
  assert.ok(looksLikeConfirmshaming("No thanks, I don't care about my safety"));
  assert.ok(!looksLikeConfirmshaming("No thanks"));
});

test("primary actions outscore noise", () => {
  assert.ok(primaryScore("Continue to payment") > primaryScore("Learn more"));
  assert.ok(primaryScore("Pay now") > primaryScore("Upgrade to premium"));
  assert.ok(primaryScore("Submit application") > primaryScore("Accept all cookies"));
});

test("relevance matches intent words loosely", () => {
  assert.ok(relevance("renew my driving permit", "Renew a driving permit online") > relevance("renew my driving permit", "Register a vehicle"));
  assert.equal(relevance("", "anything"), 0);
});

test("str escapes for OpenUI Lang", () => {
  assert.equal(str('a "b"\nc'), '"a \\"b\\" c"');
});
