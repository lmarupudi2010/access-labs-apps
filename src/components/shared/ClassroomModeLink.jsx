import React from "react";
import { Link } from "react-router-dom";
import { Presentation } from "lucide-react";

// Entry point to the projector view, shown on every published book page.
export default function ClassroomModeLink({ bookId }) {
  return (
    <Link
      to={`/classroom/${bookId}`}
      className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-bold text-foreground hover:bg-muted"
    >
      <Presentation className="w-4 h-4 text-primary" /> Classroom mode
    </Link>
  );
}