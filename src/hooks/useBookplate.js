import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";

// The free bookplate lives in the Printable library, so the sign-up forms read
// its real download link from the record instead of holding a copy.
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