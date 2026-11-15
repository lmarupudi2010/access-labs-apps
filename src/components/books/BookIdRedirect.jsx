import React, { useEffect, useState } from "react";
import { Navigate, useParams } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import PageLoader from "@/components/layout/PageLoader";

// /catalog/books/{record id} was a book's address before every title had a named
// one. It now exists only as a door to /books/{slug}, so a shared or indexed id
// link never leaves a second address for the same book in search results. A book
// with no slug, or one that is no longer published, goes to the catalogue.
export default function BookIdRedirect() {
  const { id } = useParams();
  const [to, setTo] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let book = null;
      try {
        book = await base44.entities.Book.get(id);
      } catch {
        book = null;
      }
      if (cancelled) return;
      setTo(book && book.isPublished && book.slug ? `/books/${book.slug}` : "/books");
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (to) return <Navigate to={to} replace />;
  return <PageLoader />;
}