import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { getActiveProfileId } from "@/lib/readerProfiles";
import { fetchUpNext } from "@/lib/upNext";

// The end-of-book screen's main button: the top pick that is not the book just
// finished. Renders nothing when the path has nothing to offer.
export default function UpNextNextButton({ currentBookId }) {
  const [pick, setPick] = useState(null);

  useEffect(() => {
    let alive = true;
    const profileId = getActiveProfileId();
    if (!profileId) return () => { alive = false; };
    fetchUpNext(profileId).then((path) => {
      if (!alive) return;
      const next = (path?.picks || []).find((p) => p.id !== currentBookId) || null;
      setPick(next);
    });
    return () => { alive = false; };
  }, [currentBookId]);

  if (!pick) return null;

  return (
    <Link
      to={`/read-along/${pick.id}`}
      className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-primary text-primary-foreground font-bold hover:bg-primary/90 transition-colors"
    >
      Next story: {pick.title} <ArrowRight className="w-5 h-5" />
    </Link>
  );
}