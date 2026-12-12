import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BUYER_CLICK_INTENT, hasBuyerIntent } from "./checkoutIntent.js";
import { BUYER_CLICK_INTENT as BROWSER_INTENT, withBuyerIntent } from "../../src/lib/checkoutIntent.js";

test("only a buyer's click starts a checkout", () => {
  assert.equal(hasBuyerIntent(withBuyerIntent({ bookId: "b1" })), true);
  assert.equal(hasBuyerIntent({ bookId: "b1" }), false);
  assert.equal(hasBuyerIntent({ bookId: "b1", intent: "page_load" }), false);
  assert.equal(hasBuyerIntent({}), false);
  assert.equal(hasBuyerIntent(null), false);
  assert.equal(hasBuyerIntent(undefined), false);
});

test("browser and server agree on the intent value", () => {
  assert.equal(BROWSER_INTENT, BUYER_CLICK_INTENT);
});

test("withBuyerIntent keeps the item fields and cannot be overridden by them", () => {
  assert.deepEqual(withBuyerIntent({ planId: "p1", term: "yearly" }), {
    planId: "p1",
    term: "yearly",
    intent: BUYER_CLICK_INTENT,
  });
  assert.equal(withBuyerIntent({ intent: "page_load" }).intent, BUYER_CLICK_INTENT);
  assert.deepEqual(withBuyerIntent(undefined), { intent: BUYER_CLICK_INTENT });
});

test("create-checkout refuses before any rate-limit row, Wix session or purchase row", () => {
  const src = readFileSync(new URL("../functions/create-checkout/entry.ts", import.meta.url), "utf8");
  const guard = src.indexOf("if (!hasBuyerIntent(body))");
  assert.ok(guard > 0, "intent guard is missing");
  for (const later of ["checkIpRateLimit(base44", "fetch(CONSTRUCT_URL", "Base44Purchase.create("]) {
    const at = src.indexOf(later);
    assert.ok(at > guard, `${later} must run after the intent guard`);
  }
});

test("the checkout page starts the session only from the pay button", () => {
  const src = readFileSync(new URL("../../src/pages/Checkout.jsx", import.meta.url), "utf8");
  const calls = [...src.matchAll(/startCheckout\(/g)].map((m) => m.index);
  assert.equal(calls.length, 1, "Checkout.jsx should call startCheckout exactly once");
  const handler = src.indexOf("async function handlePay()");
  assert.ok(handler > 0 && calls[0] > handler, "startCheckout must be called from handlePay");
  assert.match(src, /onClick=\{handlePay\}/);
  const effects = src.split("useEffect(").slice(1).map((body) => body.split("}, [")[0]);
  for (const body of effects) {
    assert.ok(!body.includes("startCheckout"), "no effect may start a checkout on page load");
  }
});
