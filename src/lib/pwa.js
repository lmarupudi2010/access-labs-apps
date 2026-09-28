// Service worker registration + online/offline helpers.
// The SW is served from /sw.js (public/) and controls the app scope.

export function registerServiceWorker() {
  if (typeof window === "undefined") return;
  if (!("serviceWorker" in navigator)) return;
  const doRegister = () =>
    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .catch(() => {
        /* SW registration failure is non-fatal — app still works online */
      });
  // Register after the page has settled to avoid competing with first paint.
  if (document.readyState === "complete") doRegister();
  else window.addEventListener("load", doRegister);
}

export function isOnline() {
  return typeof navigator !== "undefined" ? navigator.onLine : true;
}