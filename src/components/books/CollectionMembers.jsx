import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import BookTile from "@/components/books/BookTile";

// The stories a Book Collection contains, in the order the collection lists
// them. Reads the ids saved on the collection's own record, so the list is the
// same everywhere the collection is shown. A book that is no longer published
// drops out; a collection with no members shows nothing at all.
export default function CollectionMembers({ book }) {
  const ids = Array.isArray(book?.member_book_ids)
    ? book.member_book_ids.filter((id) => typeof id === "string" && id)
    : [];
  const key = ids.join(",");
  const [members, setMembers] = useState([]);

  useEffect(() => {
    let cancelled = false;
    if (!key) {
      setMembers([]);
      return undefined;
    }
    const wanted = key.split(",");
    (async () => {
      const found = await base44.entities.Book.filter({ id: { $in: wanted } }, null, 100).catch(() => []);
      if (cancelled) return;
      const rows = Array.isArray(found) ? found : found?.items || [];
      const byId = new Map(rows.map((row) => [row.id, row]));
      setMembers(wanted.map((id) => byId.get(id)).filter((row) => row && row.isPublished !== false));
    })();
    return () => {
      cancelled = true;
    };
  }, [key]);

  if (!members.length) return null;

  return (
    <section className="mt-12">
      <h2 className="text-2xl font-extrabold text-foreground">Stories in this collection</h2>
      <p className="mt-1 text-muted-foreground">
        {members.length} {members.length === 1 ? "story" : "stories"}, in reading order.
      </p>
      <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {members.map((member) => (
          <BookTile key={member.id} book={member} />
        ))}
      </div>
    </section>
  );
}