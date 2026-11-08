// A single queue for the grown-up gate. Anything outside React (a link handler,
// a payment entry point) can ask for an adult check and await the answer; the
// gate itself is rendered once, by GrownUpGateProvider. Nothing about the answer
// is kept: every call asks again.
let ask = null;

export function bindGrownUpGate(fn) {
  ask = typeof fn === "function" ? fn : null;
}

export function requestGrownUp() {
  return ask ? ask() : Promise.resolve(true);
}