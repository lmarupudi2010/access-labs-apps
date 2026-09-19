import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Star, ChevronLeft, ChevronRight, BookOpen, Smartphone, ArrowRight } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Image } from "@/components/ui/image";
import { hasText } from "@/lib/homeUtils";

const SLIDE_MS = 5500;
const MAX_SLIDES = 6;

const TYPE_META = {
  Book: { label: "Book", icon: BookOpen, route: "/Catalog/Books" },
  App: { label: "App", icon: Smartphone, route: "/Catalog/Apps" },
};

function buildSlides(books, apps, ratings) {
  const items = [
    ...(books || []).map((b) => ({
      id: b.id,
      type: "Book",
      title: b.title,
      subtitle: hasText(b.author) ? `by ${b.author}` : hasText(b.themes) ? b.themes : "",
      image: b.coverImageUrl,
      category: b.category,
    })),
    ...(apps || []).map((a) => ({
      id: a.id,
      type: "App",
      title: a.name,
      subtitle: a.tagline || a.description || "",
      image: a.imageUrl,
      category: null,
    })),
  ];
  return items
    .map((it) => {
      const r = ratings[it.id] || { avg: 0, count: 0 };
      return { ...it, rating: r.avg, count: r.count };
    })
    .filter((it) => it.count > 0 && it.rating > 0)
    .sort((a, b) => b.rating - a.rating || b.count - a.count)
    .slice(0, MAX_SLIDES);
}

export default function HeroSlideshow() {
  const [items, setItems] = useState({ books: [], apps: [] });
  const [ratings, setRatings] = useState({});
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [books, apps, reviews] = await Promise.all([
          base44.entities.Book.filter({ isPublished: true }, "sortOrder", 100),
          base44.entities.App.filter({ isPublished: true }, "sortOrder", 100),
          base44.entities.Review.filter({ isApproved: true }, "-created_date", 300),
        ]);
        if (cancelled) return;
        setItems({ books, apps });
        const map = {};
        for (const r of reviews) {
          const k = r.targetId;
          if (!k) continue;
          if (!map[k]) map[k] = { sum: 0, count: 0 };
          map[k].sum += Number(r.rating) || 0;
          map[k].count += 1;
        }
        const out = {};
        for (const k of Object.keys(map)) {
          out[k] = { avg: map[k].sum / map[k].count, count: map[k].count };
        }
        setRatings(out);
      } catch {
        /* data unavailable — slideshow stays empty */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const slides = useMemo(() => buildSlides(items.books, items.apps, ratings), [items, ratings]);

  useEffect(() => {
    if (index > slides.length - 1) setIndex(0);
  }, [slides.length, index]);

  useEffect(() => {
    if (paused || slides.length <= 1) return;
    timerRef.current = setInterval(() => {
      setIndex((i) => (i + 1) % slides.length);
    }, SLIDE_MS);
    return () => clearInterval(timerRef.current);
  }, [paused, slides.length]);

  if (slides.length === 0) {
    return (
      <div className="relative rounded-3xl overflow-hidden soft-shadow-lg bg-muted h-[360px] md:h-[480px]">
        <Image
          src="https://media.base44.com/images/public/6aac5b702d3cebcc19353126/d8c6f7b5d_generated_ebcb2266.jpg"
          alt="A parent reading a storybook to a child"
          className="w-full h-full object-cover"
          fittingType="fill"
        />
      </div>
    );
  }

  const go = (n) => setIndex((n + slides.length) % slides.length);

  return (
    <div
      className="relative rounded-3xl overflow-hidden soft-shadow-lg bg-foreground/5"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="relative h-[360px] md:h-[480px]">
        {slides.map((s, i) => {
          const meta = TYPE_META[s.type];
          const Icon = meta.icon;
          const active = i === index;
          return (
            <div
              key={s.id}
              className={`absolute inset-0 transition-opacity duration-700 ${active ? "opacity-100" : "opacity-0 pointer-events-none"}`}
              aria-hidden={!active}
            >
              {s.image ? (
                <Image src={s.image} alt={s.title} className="w-full h-full object-cover" fittingType="fill" />
              ) : (
                <div className="w-full h-full bg-muted flex items-center justify-center">
                  <Icon className="w-16 h-16 text-muted-foreground/30" strokeWidth={1.5} />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-5 md:p-7 text-white">
                <div className="flex items-center gap-2 mb-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 backdrop-blur text-[11px] font-bold uppercase tracking-wide">
                    <Icon className="w-3.5 h-3.5" />
                    {meta.label}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-accent text-accent-foreground text-[11px] font-bold">
                    <Star className="w-3.5 h-3.5 fill-current" />
                    {s.rating.toFixed(1)}
                    <span className="opacity-80 font-medium">({s.count})</span>
                  </span>
                </div>
                <h3 className="text-xl md:text-2xl font-extrabold leading-tight drop-shadow-sm">{s.title}</h3>
                {hasText(s.subtitle) && (
                  <p className="mt-1 text-sm text-white/80 line-clamp-2 max-w-md">{s.subtitle}</p>
                )}
                <Link
                  to={`${meta.route}/${s.id}`}
                  className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-foreground text-sm font-semibold hover:bg-white/90 transition-colors"
                >
                  View {meta.label}
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>

      {slides.length > 1 && (
        <>
          <button
            onClick={() => go(index - 1)}
            className="absolute left-2 md:left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full glass border border-white/40 flex items-center justify-center text-foreground hover:bg-white/90 transition-colors"
            aria-label="Previous slide"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            onClick={() => go(index + 1)}
            className="absolute right-2 md:right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full glass border border-white/40 flex items-center justify-center text-foreground hover:bg-white/90 transition-colors"
            aria-label="Next slide"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
          <div className="absolute bottom-3 right-4 flex items-center gap-1.5">
            {slides.map((_, i) => (
              <button
                key={i}
                onClick={() => setIndex(i)}
                className={`h-1.5 rounded-full transition-all ${i === index ? "w-6 bg-white" : "w-1.5 bg-white/50 hover:bg-white/80"}`}
                aria-label={`Go to slide ${i + 1}`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}