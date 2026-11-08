import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Newspaper } from "lucide-react";
import { Image } from "@/components/ui/image";
import { hasText } from "@/lib/homeUtils";
import { resolveImage } from "@/lib/recordImage";

const CATEGORY_TONE = {
  Health: "bg-primary/10 text-primary",
  Safety: "bg-accent/15 text-accent-foreground",
  Nutrition: "bg-primary/10 text-primary",
  Parenting: "bg-accent/15 text-accent-foreground",
  Learning: "bg-primary/10 text-primary",
};

const CATEGORY_HEADER = {
  Health: "bg-primary/15 text-primary",
  Safety: "bg-accent/20 text-accent-foreground",
  Nutrition: "bg-primary/15 text-primary",
  Parenting: "bg-accent/20 text-accent-foreground",
  Learning: "bg-primary/15 text-primary",
};

export default function PostCard({ post }) {
  return (
    <article className="group rounded-2xl bg-card border border-border soft-shadow overflow-hidden flex flex-col h-full hover:-translate-y-1 transition-transform duration-300">
      <div className="relative h-44 overflow-hidden">
        {resolveImage(post) ? (
          <Image
            src={resolveImage(post)}
            alt={`${post.title} preview`}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            fittingType="fill"
          />
        ) : (
          <div className={`w-full h-full flex flex-col items-center justify-center ${CATEGORY_HEADER[post.category] || "bg-muted text-muted-foreground"}`}>
            <Newspaper className="w-8 h-8 mb-2 opacity-70" strokeWidth={1.5} />
            <span className="text-sm font-bold uppercase tracking-wide">{post.category || "Article"}</span>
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