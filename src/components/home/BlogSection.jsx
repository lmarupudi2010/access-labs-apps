import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Newspaper } from "lucide-react";
import { Image } from "@/components/ui/image";
import SectionHeading from "@/components/home/SectionHeading";
import { hasText } from "@/lib/homeUtils";

const CATEGORY_TONE = {
  Health: "bg-primary/10 text-primary",
  Safety: "bg-accent/15 text-accent-foreground",
  Nutrition: "bg-primary/10 text-primary",
  Parenting: "bg-accent/15 text-accent-foreground",
  Learning: "bg-primary/10 text-primary",
};

function PostCard({ post }) {
  return (
    <article className="group rounded-2xl bg-card border border-border soft-shadow overflow-hidden flex flex-col hover:-translate-y-1 transition-transform duration-300">
      <div className="relative h-44 bg-muted overflow-hidden">
        {post.coverImageUrl ? (
          <Image src={post.coverImageUrl} alt={post.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" fittingType="fill" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted-foreground/40">
            <Newspaper className="w-10 h-10" strokeWidth={1.5} />
          </div>
        )}
        {hasText(post.category) && (
          <span className={`absolute top-3 left-3 px-3 py-1 rounded-full text-xs font-bold ${CATEGORY_TONE[post.category] || "bg-muted text-muted-foreground"}`}>
            {post.category}
          </span>
        )}
      </div>
      <div className="p-6 flex flex-col flex-1">
        <h3 className="text-lg font-bold text-foreground leading-tight line-clamp-2">{post.title}</h3>
        {hasText(post.excerpt) && (
          <p className="mt-2 text-sm text-muted-foreground line-clamp-3 flex-1">{post.excerpt}</p>
        )}
        <Link
          to={`/Blogs/${post.slug || post.id}`}
          className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-accent transition-colors"
        >
          Read More
          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
        </Link>
      </div>
    </article>
  );
}

export default function BlogSection({ setting, posts }) {
  const list = (posts || []).slice(0, 3);
  return (
    <section id="blog" className="bg-secondary/40 border-y border-border scroll-mt-24">
      <div className="container-pad mx-auto max-w-pad py-20">
        <SectionHeading title={setting?.blogSectionTitle} viewAllLabel="View All Posts" viewAllTo="/Blogs" />
        {list.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center text-muted-foreground">
            No posts published yet.
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {list.map((p) => <PostCard key={p.id} post={p} />)}
          </div>
        )}
      </div>
    </section>
  );
}