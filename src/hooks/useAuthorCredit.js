import { useEffect, useState } from "react";
import { fetchPublishedAuthors, joinAuthorNames } from "@/lib/authorCredit";

// The catalogue's author credit, e.g. "Rao Marupudi". Empty until it loads (or
// when no published book credits an author), so a line can hide the credit
// rather than print a name that is not on the site.
export default function useAuthorCredit() {
  const [names, setNames] = useState([]);

  useEffect(() => {
    let cancelled = false;
    fetchPublishedAuthors()
      .then((list) => {
        if (!cancelled) setNames(list);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return joinAuthorNames(names);
}