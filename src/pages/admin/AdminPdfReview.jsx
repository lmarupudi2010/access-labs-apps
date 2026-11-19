import React, { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import PdfPageEditor from "@/components/admin/pdf/PdfPageEditor";
import { ArrowLeft, Loader2 } from "lucide-react";

export default function AdminPdfReview() {
  const { bookId } = useParams();
  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        setBook(await base44.entities.Book.get(bookId));
      } catch {
        setBook(null);
      }
      setLoading(false);
    })();
  }, [bookId]);

  if (loading)
    return (
      <div className="p-8 text-muted-foreground flex items-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading…
      </div>
    );
  if (!book)
    return (
      <div className="p-8">
        Book not found.{" "}
        <Link to="/admin/pdfimport" className="text-primary hover:underline">
          Back
        </Link>
      </div>
    );

  return (
    <div className="p-6 md:p-8 max-w-3xl mx-auto">
      <Link
        to="/admin/pdfimport"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4"
      >
        <ArrowLeft className="w-4 h-4" /> Back to imports
      </Link>
      <h1 className="text-2xl font-extrabold mb-1">{book.title}</h1>
      <p className="text-sm text-muted-foreground mb-6">
        Status: {book.importStatus} · {book.isPublished ? "Published" : "Draft"} ·{" "}
        {book.pageCount || 0} pages
      </p>
      <PdfPageEditor book={book} />
    </div>
  );
}