import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { base44 } from "@/api/base44Client";

// The address printed in a coloring QR when the book has its own share
// address: /c/{slug}/{page}. The scan is counted first, then the visitor is
// forwarded to that address. Nothing is drawn here.
export default function ColoringScanLink() {
  const { slug, page } = useParams();
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await base44.functions
        .invoke("recordColoringScan", { slug, page: Number(page) || 1 })
        .catch(() => null);
      if (cancelled) return;
      const destination = res?.data?.destination;
      if (!destination) {
        setStatus("missing");
        return;
      }
      window.location.replace(destination);
    })();
    return () => {
      cancelled = true;
    };
  }, [slug, page]);

  if (status === "missing") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-6">
        <div className="text-center">
          <h1 className="text-2xl font-extrabold text-foreground">That coloring page was not found</h1>
          <Link to="/books" className="mt-4 inline-flex font-semibold text-primary">
            Browse the library
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-background">
      <div className="w-8 h-8 border-4 border-border border-t-primary rounded-full animate-spin" />
      <p className="text-sm font-semibold text-muted-foreground">Opening your coloring page…</p>
    </div>
  );
}