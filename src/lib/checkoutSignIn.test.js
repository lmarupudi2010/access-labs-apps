import test from "node:test";
import assert from "node:assert/strict";
import { requiresSignIn, signInHref } from "./checkoutSignIn.js";

test("membership plans and top-ups need a signed-in buyer", () => {
  assert.equal(requiresSignIn({ kind: "plan", id: "p1" }), true);
  assert.equal(requiresSignIn({ kind: "topup", id: "p1" }), true);
});

test("downloads and single books stay open to signed-out buyers", () => {
  assert.equal(requiresSignIn({ kind: "product", id: "d1" }), false);
  assert.equal(requiresSignIn({ kind: "book", id: "b1" }), false);
  assert.equal(requiresSignIn(null), false);
});

test("sign-in links return to the same checkout and refuse foreign destinations", () => {
  assert.equal(
    signInHref("/login", "/Checkout?plan=abc&term=monthly"),
    "/login?returnTo=%2FCheckout%3Fplan%3Dabc%26term%3Dmonthly"
  );
  assert.equal(signInHref("/register", "//evil.example"), "/register?returnTo=%2F");
  assert.equal(signInHref("/login", "https://evil.example"), "/login?returnTo=%2F");
});
