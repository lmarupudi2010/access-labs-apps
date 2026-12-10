import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Newspaper } from "lucide-react";
import moment from "moment";
import { base44 } from "@/api/base44Client";
import { Image } from "@/components/ui/image";
import { resolveImage } from "@/lib/recordImage";
import { hasText } from "@/lib/homeUtils";

// The three newest published posts, as one compact strip under the shelves.
// It reads the blog itself, so a post published today appears without anyone
// touching the home page, and the whole section stays hidden while the blog is
// empty.
export default function LatestFromBlog({ className = "mt-10" }) {
  const [posts, setPosts] = useState([]);

  useEffect(() => {
    let cancelled = false;
    base44.entities.BlogPost
      .filter({ isPublished: true }, "-publishedDate", 3)
      .then((rows) => {
        if (cancelled) return;
        const items = rows?.items || rows || [];
        setPosts(items.filter((post) => post && post.isPublished !== false).slice(0, 3));
      })
      .catch(() => {
        if (!cancelled) setPosts([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (posts.length === 0) return null;

  return (
    <section className={`container-pad mx-auto max-w-pad ${className}`}>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <h2 className="font-display text-2xl font-extrabold text-foreground md:text-3xl">
          Latest from the blog
        </h2>
        <Link
          to="/blogs"
          className="group inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-accent transition-colors"
        >
          Read the blog <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {posts.map((post) => {
          const image = resolveImage(post);
          const date = hasText(post.publishedDate) && moment(post.publishedDate).isValid()
            ? moment(post.publishedDate).format("D MMM YYYY")
            : "";
          return (
            <Link
              key={post.id}
              to={`/blogs/${post.slug || post.id}`}
              className="group flex gap-3.5 rounded-2xl border border-border bg-card p-3 soft-shadow transition-colors hover:border-primary/40"
            >
              <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-border bg-muted">
                {image ? (
                  <Image
                    src={image}
                    alt={`${post.title} preview`}
                    className="h-full w-full object-cover"
                    fittingType="fill"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-secondary text-primary">
                    <Newspaper className="h-6 w-6 opacity-70" strokeWidth={1.5} />
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                {hasText(post.category) && (
                  <p className="text-[11px] font-bold uppercase tracking-wide text-primary">{post.category}</p>
                )}
                <h3 className="mt-1 line-clamp-2 text-sm font-bold leading-snug text-foreground transition-colors group-hover:text-primary">
                  {post.title}
                </h3>
                {date && <p className="mt-1 text-xs text-muted-foreground">{date}</p>}
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}