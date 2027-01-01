import React, { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import { coloringPagePath } from "@/lib/coloringPageId";
import { onlineColoringPathForBook } from "@/lib/onlineColoringTarget";
import { resolveReadBook } from "@/lib/readBookResolve";

// The address printed in a coloring-page QR code: /color/{slug}/{page}.
// It only resolves the book and opens that page's canvas. It does not draw.
// Pilot packs (My First Colors, Kids Mandala) keep dedicated page pictures on
// /coloring-packs, so those catalogues open there instead of the PDF canvas.
export default function ColoringShortLink() {
  const { slug, page } = useParams();
  const pageNumber = page == null || page === "" ? 1 : Number(page);
  const { setting, loading: settingLoading } = useSiteSetting();
  const [bookId, setBookId] = useState("");
  const [targetPath, setTargetPath] = useState("");
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    let cancelled = false;
    if (!slug || !Number.isInteger(pageNumber) || pageNumber < 1) {
      setStatus("missing");
      return undefined;
    }
    (async () => {
      const found = await resolveReadBook(slug).catch(() => null);
      if (cancelled) return;
      if (!found) {
        setStatus("missing");
        return;
      }
      const pilotOrShort = onlineColoringPathForBook(found, `?page=${pageNumber}`);
      // Prefer the pilot pack path when this catalogue book is one of the two
      // on-screen packs; otherwise keep the ordinary canvas address.
      if (pilotOrShort && pilotOrShort.startsWith("/coloring-packs/")) {
        setTargetPath(pilotOrShort);
      } else {
        setBookId(found.id);
      }
      setStatus("ready");
    })();
    return () => {
      cancelled = true;
    };
  }, [slug, pageNumber]);

  if (settingLoading || status === "loading") return <PageLoader />;
  if (status === "ready" && targetPath) {
    return <Navigate to={targetPath} replace />;
  }
  if (status === "ready" && bookId) {
    return <Navigate to={coloringPagePath(bookId, pageNumber)} replace />;
  }

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-pad py-16 text-center">
        <h1 className="text-2xl font-extrabold text-foreground">That coloring page was not found</h1>
        <Link to="/books" className="mt-4 inline-flex font-semibold text-primary">
          Browse the library
        </Link>
      </div>
    </PageShell>
  );
}
