import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";

// The bookplate lives in the Printable library. Its file field is hidden from
// client reads, so the sign-up forms download it through the server by id.
export default function useBookplate() {
  const [bookplate, setBookplate] = useState(null);

  useEffect(() => {
    let cancelled = false;
    base44.entities.Printable.filter({ slug: "this-book-belongs-to-bookplate" })
      .then((rows) => {
        if (!cancelled) setBookplate((rows || [])[0] || null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return bookplate;
}