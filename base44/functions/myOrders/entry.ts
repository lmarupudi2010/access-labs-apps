import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";
import { internalError } from "../../shared/internalError.ts";

// The signed-in buyer's own order list for "My account".
//
// Every row comes from the Base44Purchase records the checkout and the payments webhook wrote,
// and only ever the rows belonging to THIS buyer: the account id create-checkout stored, or the
// address Base44 Payments recorded on the order (a purchase made before the buyer signed in,
// which the webhook matches to the account by email). Nothing the browser sends selects rows, so
// one customer can never see another's order.
//
// An abandoned checkout is not an order: a pending row counts as "confirming" for a day, then
// drops off. A canceled row is never listed.

const PENDING_WINDOW_MS = 24 * 60 * 60 * 1000;
const LEGACY_PLAN_KEYS = ["all_access_monthly", "all_access_annual", "family_club_monthly"];

function kindOf(key: string): "book" | "membership" | "download" {
  if (key.startsWith("book:")) return "book";
  if (key.startsWith("plan:") || LEGACY_PLAN_KEYS.includes(key)) return "membership";
  return "download";
}

export default async function (req: Request) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: "Sign in to see your orders" }, { status: 401 });

    const db = base44.asServiceRole;
    const email = String(user.email || "").toLowerCase();

    const [byUser, byEmail] = await Promise.all([
      db.entities.Base44Purchase.filter({ appUserId: user.id }).catch(() => []),
      email ? db.entities.Base44Purchase.filter({ buyerEmail: user.email }).catch(() => []) : Promise.resolve([]),
    ]);

    // Keep one row per purchase, and re-check ownership here: only this buyer's rows go out.
    const seen = new Set<string>();
    const mine: any[] = [];
    for (const p of [...(byUser || []), ...(byEmail || [])]) {
      if (!p || seen.has(p.id)) continue;
      const owned =
        p.appUserId === user.id || (!!email && String(p.buyerEmail || "").toLowerCase() === email);
      if (!owned) continue;
      seen.add(p.id);
      mine.push(p);
    }

    const now = Date.now();
    const rows = mine.filter((p) => {
      if (p.status === "paid") return true;
      if (p.status !== "pending") return false;
      const started = new Date(p.created_date || 0).getTime();
      return Number.isFinite(started) && now - started < PENDING_WINDOW_MS;
    });

    const bookIds = Array.from(
      new Set(
        rows
          .map((p) => String(p.productId || ""))
          .filter((key) => key.startsWith("book:"))
          .map((key) => key.slice(5))
          .filter(Boolean)
      )
    );
    const productIds = Array.from(
      new Set(
        rows
          .map((p) => String(p.productId || ""))
          .filter((key) => key && kindOf(key) === "download")
      )
    );

    const [books, products] = await Promise.all([
      bookIds.length
        ? db.entities.Book.filter({ id: { $in: bookIds } }).catch(() => [])
        : Promise.resolve([]),
      productIds.length
        ? db.entities.DigitalProduct.filter({ id: { $in: productIds } }).catch(() => [])
        : Promise.resolve([]),
    ]);

    const bookById = new Map((books || []).map((b: any) => [b.id, b]));
    const productById = new Map((products || []).map((p: any) => [p.id, p]));

    const orders = rows
      .sort((a, b) =>
        String(b.paidAt || b.created_date || "").localeCompare(String(a.paidAt || a.created_date || ""))
      )
      .slice(0, 100)
      .map((p) => {
        const key = String(p.productId || "");
        const kind = kindOf(key);
        const bookId = kind === "book" ? key.slice(5) : "";
        const book: any = bookId ? bookById.get(bookId) : null;
        const product: any = kind === "download" ? productById.get(key) : null;
        const hasFile = !!(
          product &&
          (String(product.downloadUrl || "").trim() || String(product.file_uri || "").trim())
        );
        return {
          id: p.id,
          date: p.paidAt || p.created_date || null,
          title: String(p.productName || book?.title || product?.title || "Your order"),
          amount: Number(p.amount) || 0,
          currency: String(p.currency || "USD").toUpperCase(),
          status: p.status === "paid" ? "paid" : "pending",
          kind,
          bookSlug: book?.slug || null,
          productId: kind === "download" ? key : null,
          hasFile,
          isBundle: !!(product && product.series_slug),
        };
      });

    return Response.json({ orders });
  } catch (error) {
    return internalError(error, "myOrders");
  }
}