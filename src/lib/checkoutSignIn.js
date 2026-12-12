// A membership is granted to an account, so its checkout starts only for a signed-in buyer
// (create-checkout enforces the same rule on the server). Downloads and single books stay
// open to signed-out buyers: the paid row alone unlocks them, matched by email on sign-in.
// Top-ups are for an existing member, so they need an account too.

export function requiresSignIn(request) {
  return !!request && (request.kind === "plan" || request.kind === "topup");
}

// Where the sign-in and sign-up pages send the buyer afterwards: back to this exact checkout.
export function signInHref(path, returnTo) {
  const back = String(returnTo || "");
  const safe = back.startsWith("/") && !back.startsWith("//") && !back.includes("\\") ? back : "/";
  return `${path}?returnTo=${encodeURIComponent(safe)}`;
}
