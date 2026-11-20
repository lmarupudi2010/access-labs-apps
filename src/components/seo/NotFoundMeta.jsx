import { useEffect } from "react";
import { applyNoindex, applySeo } from "@/lib/seo";

// A detail page whose item does not exist (a book, a series or a blog post that
// was renamed or removed): the page gets a title of its own instead of keeping
// the previous page's, stays out of the index, and carries a real 404 for
// crawlers. Only rendered once the lookup has finished, so a page that is still
// loading is never marked as missing.
export default function NotFoundMeta({ title = "Page not found", description }) {
  useEffect(() => {
    applySeo({ title, description });
    const removeRobots = applyNoindex();
    const status = document.createElement("meta");
    status.setAttribute("name", "prerender-status-code");
    status.setAttribute("content", "404");
    document.head.appendChild(status);
    return () => {
      removeRobots();
      if (status.parentNode) status.parentNode.removeChild(status);
    };
  }, [title, description]);

  return null;
}