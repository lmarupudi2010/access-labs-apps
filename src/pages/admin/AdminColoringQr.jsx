import React, { useEffect, useState } from "react";
import { QrCode, ExternalLink, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";

// How often each coloring book's printed QR code has been scanned.
// The count comes from ColoringScan records written by recordColoringScan.
export default function AdminColoringQr() {
  const [books, setBooks] = useState([]);
  const [counts, setCounts] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [allBooks, grouped] = await Promise.all([
        base44.entities.Book.list("-created_date", 2000),
        base44.entities.ColoringScan.aggregate({ groupBy: "bookId" }).catch(() => ({ rows: [] })),
      ]);
      const coloring = allBooks.filter(
        (b) =>
          /Coloring Book/i.test(String(b.bookType || "")) ||
          /Coloring Book/i.test(String(b.category || ""))
      );
      const map = {};
      (grouped?.rows || []).forEach((row) => {
        map[row.bookId] = Number(row.count) || 0;
      });
      setBooks(coloring.sort((a, b) => (map[b.id] || 0) - (map[a.id] || 0)));
      setCounts(map);
      setLoading(false);
    })();
  }, []);

  const totalScans = Object.values(counts).reduce((sum, n) => sum + n, 0);
  const linked = books.filter((b) => String(b.coloring_qr_url || "").trim()).length;

  return (
    <div className="p-6 max-w-5xl">
      <div className="flex items-center gap-2">
        <QrCode className="w-5 h-5 text-primary" />
        <h1 className="text-2xl font-extrabold text-foreground">Coloring QR scans</h1>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Every scan of a printed coloring QR is counted here before the reader is sent on to the book's
        share address.
      </p>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Total scans</p>
          <p className="mt-1 text-3xl font-extrabold text-foreground">{totalScans}</p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Books with a link</p>
          <p className="mt-1 text-3xl font-extrabold text-foreground">{linked}</p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Coloring books</p>
          <p className="mt-1 text-3xl font-extrabold text-foreground">{books.length}</p>
        </div>
      </div>

      {loading ? (
        <p className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading scans…
        </p>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Book</th>
                <th className="px-4 py-3">Catalogue</th>
                <th className="px-4 py-3">Scans</th>
                <th className="px-4 py-3">Share address</th>
              </tr>
            </thead>
            <tbody>
              {books.map((book) => {
                const url = String(book.coloring_qr_url || "").trim();
                return (
                  <tr key={book.id} className="border-t border-border">
                    <td className="px-4 py-3 font-semibold text-foreground">{book.title}</td>
                    <td className="px-4 py-3 text-muted-foreground">{book.catalogNumber || "—"}</td>
                    <td className="px-4 py-3 font-bold text-foreground">{counts[book.id] || 0}</td>
                    <td className="px-4 py-3">
                      {url ? (
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-primary underline"
                        >
                          Open <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span className="text-muted-foreground">Not set</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}