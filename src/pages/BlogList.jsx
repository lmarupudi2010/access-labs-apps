import React, { useEffect, useState } from "react";
import { applySeo } from "@/lib/seo";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import PostCard from "@/components/shared/PostCard";
import BlogNewsletterSignup from "@/components/blog/BlogNewsletterSignup";
import { READING_BLOG_POSTS } from "@/lib/readingBlog";

export default function BlogList() {
  React.useEffect(() => {
    applySeo({
      title: "Blog: reading, safety & nutrition notes",
      description:
        "Short, practical notes for parents and teachers on reading aloud together, family safety and everyday nutrition.",
      path: "/blogs",
    });
  }, []);
  const { setting, loading: settingLoading } = useSiteSetting();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    base44.entities.BlogPost
      .filter({ isPublished: true }, "-publishedDate", 200)
      .then((rows) => {
        if (!cancelled) {
          setPosts([...(rows || []), ...READING_BLOG_POSTS]);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPosts([...READING_BLOG_POSTS]);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (settingLoading) return <PageLoader />;

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-pad py-10">
        <nav className="flex items-center gap-1.5 text-sm text-muted-foreground mb-6">
          <Link to="/" className="hover:text-primary">Home</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-foreground font-medium">Blog</span>
        </nav>
        <h1 className="text-4xl md:text-5xl font-extrabold text-foreground">Latest Insights</h1>
        <p className="mt-2 text-muted-foreground">{loading ? "Loading…" : `${posts.length} articles`}</p>

        <div className="mt-10">
          {loading ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-72 rounded-2xl bg-muted animate-pulse" />
              ))}
            </div>
          ) : posts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center text-muted-foreground">
              No articles published yet.
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {posts.map((p) => (
                <PostCard key={p.id} post={p} />
              ))}
            </div>
          )}
        </div>

        <div className="mt-14 max-w-3xl">
          <BlogNewsletterSignup />
        </div>
      </div>
    </PageShell>
  );
}