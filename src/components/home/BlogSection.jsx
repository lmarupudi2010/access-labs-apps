import React from "react";
import PostCard from "@/components/shared/PostCard";
import SectionHeading from "@/components/home/SectionHeading";

export default function BlogSection({ setting, posts }) {
  const list = (posts || []).slice(0, 3);
  return (
    <section id="blog" className="bg-secondary/40 border-y border-border scroll-mt-24">
      <div className="container-pad mx-auto max-w-pad py-20">
        <SectionHeading title={setting?.blogSectionTitle} viewAllLabel="View All Posts" viewAllTo="/blogs" />
        {list.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center text-muted-foreground">
            No posts published yet.
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {list.map((p) => (
              <PostCard key={p.id} post={p} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}