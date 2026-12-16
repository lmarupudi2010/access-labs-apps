// Who may read or change the picture-book publishing data.
//
// An editor is either an app admin (user.role === "admin") or an address listed
// as active in EditorAccess. The check runs server-side only: the picture-book
// entities are admin-read, and every page reaches them through the three
// functions below, which use the service role after this check passes.
export async function resolveEditor(base44, user) {
  if (!user) return false;
  if (user.role === "admin") return true;

  const email = String(user.email || "").trim().toLowerCase();
  if (!email) return false;

  const page = await base44.asServiceRole.entities.EditorAccess.filter({ active: true }, { limit: 200 });
  const rows = page.items || page || [];
  return rows.some((row) => String(row.email || "").trim().toLowerCase() === email);
}

// The seven files an edition carries, in the order the editor shows them.
export const PICTURE_BOOK_FILE_KEYS = [
  "cover_wrap_pdf",
  "front_cover",
  "kindle_cover",
  "interior_pdf",
  "complete_book_pdf",
  "parents_teachers_guide",
  "read_along_page",
];

export const PICTURE_BOOK_STATUSES = ["draft", "ready", "published"];