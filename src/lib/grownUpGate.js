// A single queue for the grown-up gate. Anything outside React (a link handler,
// a payment entry point) can ask for an adult check and await the answer; the
// gate itself is rendered once, by GrownUpGateProvider. Nothing about the answer
// is kept: every call asks again.
let ask = null;

export function bindGrownUpGate(fn) {
  ask = typeof fn === "function" ? fn : null;
}

export function requestGrownUp() {
  // No gate is mounted: do not treat that as a pass. A payment or outbound
  // link waits until the check can actually run.
  return ask ? ask() : Promise.resolve(false);
}