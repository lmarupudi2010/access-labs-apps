import { base44 } from "@/api/base44Client";
import { withBuyerIntent } from "@/lib/checkoutIntent";

// Starts a one-off checkout for a digital download through Base44 Payments and returns the URL
// to send the buyer to. Only the product's record id is sent: the server reads the price from
// that record, so the amount can never be tampered with from here.
export async function startDigitalCheckout(productId) {
  const res = await base44.functions.invoke("create-checkout", withBuyerIntent({ productId }));
  return (res && res.data && res.data.redirectUrl) || null;
}

// Mints the buyer's own download link. The server checks the paid purchase before signing the
// file, so a visitor who hasn't paid never gets a URL.
export async function fetchDigitalDownload(productId) {
  const res = await base44.functions.invoke("getDigitalDownloadUrl", { productId });
  return (res && res.data) || null;
}