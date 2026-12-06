import { Link } from "react-router-dom";
import RecordImage from "@/components/shared/RecordImage";
import { BookOpen } from "lucide-react";

// The Free half stories shelf: each age band, this week's three stories.
export default function FreeHalfStories({ groups }) {
  if (!groups.length) {
    return (
      <p className="mt-10 text-muted-foreground">No stories are ready for a free half this week.</p>
    );
  }
  return (
    <div className="mt-10 space-y-12">
      {groups.map((group) => (
        <section key={group.id} aria-label={group.label}>
          <h2 className="font-display text-2xl font-extrabold text-foreground">{group.label}</h2>
          <div className="mt-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {group.books.map((book) => (
              <Link
                key={book.id}
                to={`/read-along/${book.id}?sample=half`}
                className="rounded-2xl border border-border bg-card overflow-hidden soft-shadow hover:-translate-y-1 transition-transform"
              >
                <div className="aspect-square bg-muted">
                  <RecordImage record={book} title={book.title} kind="cover" fit="contain" />
                </div>
                <div className="p-4">
                  <h3 className="font-bold text-foreground leading-tight">{book.title}</h3>
                  <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                    <BookOpen className="w-4 h-4" /> Read the first half
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
