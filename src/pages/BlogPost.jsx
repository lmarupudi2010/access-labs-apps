import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { format } from "date-fns";
import { ChevronRight, ArrowLeft } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import PostCard from "@/components/shared/PostCard";
import BlogNewsletterSignup from "@/components/blog/BlogNewsletterSignup";
import { Image } from "@/components/ui/image";
import { hasText } from "@/lib/homeUtils";
import { sanitizeHtml } from "@/lib/sanitize";
import { resolveImage } from "@/lib/recordImage";
import { applySeo, breadcrumbJsonLd } from "@/lib/seo";
import NotFoundMeta from "@/components/seo/NotFoundMeta";
import { readingBlogBySlug } from "@/lib/readingBlog";

const CATEGORY_TONE = {
  Health: "bg-primary/10 text-primary",
  Safety: "bg-accent/15 text-accent-foreground",
  Nutrition: "bg-primary/10 text-primary",
  Parenting: "bg-accent/15 text-accent-foreground",
  Learning: "bg-primary/10 text-primary",
};

// The post body is stored as HTML — flatten it for the meta description.
function plainText(html) {
  return String(html || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

export default function BlogPost() {
  const { slug } = useParams();
  const { setting, loading: settingLoading } = useSiteSetting();
  const [post, setPost] = useState(null);
  const [related, setRelated] = useState([]);
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setStatus("loading");
      try {
        const rows = await base44.entities.BlogPost.filter({ slug, isPublished: true });
        const current = (rows && rows[0]) || readingBlogBySlug(slug);
        if (!current) {
          if (!cancelled) setStatus("notfound");
          return;
        }
        let rel = [];
        if (hasText(current.category)) {
          const r = await base44.entities.BlogPost
            .filter({ category: current.category, isPublished: true }, "-publishedDate", 20)
            .catch(() => []);
          rel = (r || []).filter((p) => p.id !== current.id).slice(0, 3);
        }
        if (cancelled) return;
        setPost(current);
        setRelated(rel);
        setStatus("found");
      } catch {
        const fallback = readingBlogBySlug(slug);
        if (!cancelled) {
          if (fallback) {
            setPost(fallback);
            setRelated([]);
            setStatus("found");
          } else setStatus("notfound");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  // Each post gets its own title, description and canonical instead of
  // inheriting the site-wide defaults.
  useEffect(() => {
    if (status !== "found" || !post) return;
    applySeo({
      title: post.title,
      description: post.excerpt || plainText(post.body),
      image: post.coverImageUrl,
      path: `/blogs/${post.slug || post.id}`,
      type: "article",
      jsonLd: breadcrumbJsonLd([
        { name: "Home", path: "/" },
        { name: "Journal", path: "/blogs" },
        { name: post.title, path: `/blogs/${post.slug || post.id}` },
      ]),
    });
  }, [status, post]);

  if (settingLoading || status === "loading") return <PageLoader />;

  return (
    <PageShell setting={setting}>
      <article className="container-pad mx-auto max-w-pad py-10">
        <nav className="flex items-center gap-1.5 text-sm text-muted-foreground mb-6">
          <Link to="/" className="hover:text-primary">Home</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <Link to="/blogs" className="hover:text-primary">Blog</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-foreground font-medium truncate max-w-[200px]">{post?.title}</span>
        </nav>

        {status === "notfound" || !post ? (
          <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center">
            <NotFoundMeta
              title="Post not found"
              description="This post is no longer on the site. Read the latest notes for parents and teachers instead."
            />
            <h1 className="text-2xl font-extrabold text-foreground">Post not found</h1>
            <Link to="/blogs" className="mt-4 inline-flex items-center gap-1.5 text-primary font-semibold">
              <ArrowLeft className="w-4 h-4" /> Back to blog
            </Link>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto">
            {hasText(post.category) && (
              <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${CATEGORY_TONE[post.category] || "bg-muted text-muted-foreground"}`}>
                {post.category}
              </span>
            )}
            <h1 className="mt-4 text-4xl md:text-5xl font-extrabold text-foreground leading-tight text-balance">
              {post.title}
            </h1>
            {post.publishedDate && (
              <p className="mt-3 text-sm text-muted-foreground">
                {format(new Date(post.publishedDate), "MMMM d, yyyy")}
              </p>
            )}
            {resolveImage(post) ? (
              <div className="mt-6 rounded-2xl overflow-hidden bg-muted soft-shadow">
                <Image
                  src={resolveImage(post)}
                  alt={`${post.title} preview`}
                  className="w-full h-72 md:h-96 object-cover"
                  fittingType="fill"
                />
              </div>
            ) : (
              <div className={`mt-6 rounded-2xl overflow-hidden soft-shadow h-48 md:h-64 flex flex-col items-center justify-center gap-3 p-6 text-center ${CATEGORY_TONE[post.category] || "bg-muted text-muted-foreground"}`}>
                <span className="text-sm font-bold uppercase tracking-wide">{post.category || "Article"}</span>
                <span className="text-base font-semibold text-foreground/70 line-clamp-2">{post.title}</span>
              </div>
            )}
            {hasText(post.body) && (
              <div
                className="rich-body mt-8"
                dangerouslySetInnerHTML={{ __html: sanitizeHtml(post.body) }}
              />
            )}
            <div className="mt-10">
              <BlogNewsletterSignup />
            </div>
            <div className="mt-8">
              <Link to="/blogs" className="inline-flex items-center gap-1.5 text-primary font-semibold">
                <ArrowLeft className="w-4 h-4" /> Back to all posts
              </Link>
            </div>
          </div>
        )}
      </article>

      {status === "found" && related.length > 0 && (
        <section className="bg-secondary/40 border-y border-border py-16 mt-10">
          <div className="container-pad mx-auto max-w-pad">
            <h2 className="text-2xl md:text-3xl font-extrabold text-foreground mb-8">Related reads</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {related.map((p) => (
                <PostCard key={p.id} post={p} />
              ))}
            </div>
          </div>
        </section>
      )}
    </PageShell>
  );
}