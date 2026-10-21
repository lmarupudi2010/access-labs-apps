// The Gumroad overlay script powers every Buy button (class "gumroad-button").
//
// A single-page app keeps one document while the visitor moves between pages, so the
// script is re-loaded on each page that shows Buy buttons: the previous tag is removed
// and a fresh one appended, which re-binds the overlay to the buttons now on screen.
// Every Buy button is a real link as well, so if the overlay never loads the click
// still opens Gumroad checkout in a new tab.
export const GUMROAD_SRC = "https://gumroad.com/js/gumroad.js";

export function loadGumroad() {
  if (typeof document === "undefined") return;
  document
    .querySelectorAll('script[src*="gumroad.com/js/gumroad.js"]')
    .forEach((el) => el.remove());
  const script = document.createElement("script");
  script.src = GUMROAD_SRC;
  script.async = true;
  document.body.appendChild(script);
}