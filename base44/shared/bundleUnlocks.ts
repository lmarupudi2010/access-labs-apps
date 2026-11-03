// A "book collection" bundle sells reader access to a run of stories instead of
// handing over a file. Its DigitalProduct record names the series (`series_slug`)
// and, optionally, which volumes it covers (`unlock_volumes`; empty = every
// volume). create-checkout uses this to know a bundle is sellable with no file,
// and the payments webhook uses it to grant the stories once the order is paid.
//
// Always called with the service role: the catalogue is public, and the webhook
// has no signed-in user.

export async function resolveBundleBooks(db, product) {
  const slug = String(product?.series_slug || "").trim();
  if (!slug) return [];

  const wanted = (Array.isArray(product?.unlock_volumes) ? product.unlock_volumes : [])
    .map((v) => Number(v))
    .filter((v) => Number.isFinite(v) && v > 0);

  // A book links to its series by id or by slug, depending on how it was imported.
  const series = (await db.entities.Series.filter({ slug }))?.[0] ?? null;
  const keys = [...new Set([slug, series?.id].filter(Boolean))];
  if (!keys.length) return [];

  const books = await db.entities.Book.filter(
    { isPublished: true, series: { $in: keys } },
    "sortOrder",
    500
  ).catch(() => []);

  return (books ?? []).filter((book) => {
    if (!wanted.length) return true;
    const volume = Number(book.volume);
    return Number.isFinite(volume) && wanted.includes(volume);
  });
}

// Writes one active BookEntitlement per unlocked story for the buyer. Idempotent:
// rows already written for this purchase are skipped, so a duplicate Wix delivery
// or a retry after a partial failure never doubles a grant.
export async function grantBundleEntitlements(db, product, purchase, userId) {
  if (!userId) return 0;
  const books = await resolveBundleBooks(db, product);
  if (!books.length) {
    console.error("bundle grant: no published stories matched", {
      productId: product?.id,
      seriesSlug: product?.series_slug,
      volumes: product?.unlock_volumes ?? [],
    });
    return 0;
  }

  const already = await db.entities.BookEntitlement.filter({
    userId,
    purchaseId: purchase.id,
  }).catch(() => []);
  const have = new Set((already ?? []).map((row: any) => row.bookId));

  const rows = books
    .filter((book: any) => !have.has(book.id))
    .map((book: any) => ({
      userId,
      bookId: book.id,
      accessType: "purchase",
      purchaseId: purchase.id,
      status: "active",
      purchaseDate: new Date().toISOString(),
    }));
  if (!rows.length) return 0;

  await db.entities.BookEntitlement.bulkCreate(rows);
  return rows.length;
}