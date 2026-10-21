import useGumroadOverlay from "@/hooks/useGumroadOverlay";

// Renders nothing: it keeps the Gumroad overlay in step with the buy links currently
// on screen. Rendered with a product list so the overlay follows filtering, sorting
// and "Load More".
export default function GumroadOverlay({ urls }) {
  useGumroadOverlay(urls);
  return null;
}