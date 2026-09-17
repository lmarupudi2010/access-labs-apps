import React from "react";
import { ArrowRight, ShieldCheck, Sparkles } from "lucide-react";
import { Image } from "@/components/ui/image";

export default function Hero({ heroImage }) {
  return (
    <section
      id="top"
      className="relative min-h-screen flex items-center peripheral-pad pt-32 pb-24 overflow-hidden"
    >
      {/* ambient gradient wash */}
      <div className="absolute inset-0 -z-10 pointer-events-none">
        <div className="absolute -top-32 -left-24 w-[40vw] h-[40vw] rounded-full bg-ochre/20 blur-3xl" />
        <div className="absolute bottom-0 right-0 w-[35vw] h-[35vw] rounded-full bg-sage/15 blur-3xl" />
      </div>

      <div className="grid lg:grid-cols-12 gap-12 lg:gap-16 items-center w-full">
        {/* Left: display header */}
        <div className="lg:col-span-7 unfurl">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-sage/10 text-sage text-sm font-semibold mb-8">
            <ShieldCheck className="w-4 h-4" strokeWidth={2} />
            The New Standard of Family Enrichment
          </div>

          <h1 className="font-display font-700 text-ink leading-[0.95] tracking-tight text-balance text-[clamp(2.75rem,7vw,6.5rem)]">
            Safe tools,
            <br />
            <span className="italic text-clay">soulful</span> stories,
            <br />
            made for childhood.
          </h1>

          <p className="mt-8 max-w-xl text-lg text-ink/70 leading-relaxed">
            Access Labs Apps is a boutique collection of family safety apps,
            children's books, and free printables — built with the rigor of
            structural engineering and the imagination of a blank canvas.
          </p>

          <div className="mt-10 flex flex-wrap items-center gap-4">
            <a
              href="#collection"
              className="group inline-flex items-center gap-2 px-7 py-4 rounded-full bg-clay text-canvas font-semibold tactile-shadow-soft hover:bg-ink transition-colors duration-300"
            >
              Explore the Collection
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </a>
            <a
              href="#printables"
              className="inline-flex items-center gap-2 px-7 py-4 rounded-full bg-canvas border border-ink/10 text-ink font-semibold hover:border-ink/30 transition-colors duration-300"
            >
              <Sparkles className="w-4 h-4 text-ochre" strokeWidth={2} />
              Browse Free Printables
            </a>
          </div>

          <div className="mt-12 flex items-center gap-8 text-sm text-ink/60">
            <div>
              <div className="font-display text-2xl text-ink font-600">12+</div>
              <div>Apps & Books</div>
            </div>
            <div className="w-px h-10 bg-ink/10" />
            <div>
              <div className="font-display text-2xl text-ink font-600">40k</div>
              <div>Families served</div>
            </div>
            <div className="w-px h-10 bg-ink/10" />
            <div>
              <div className="font-display text-2xl text-ink font-600">100%</div>
              <div>Ad-free promise</div>
            </div>
          </div>
        </div>

        {/* Right: image */}
        <div className="lg:col-span-5 unfurl" style={{ animationDelay: "0.15s" }}>
          <div className="relative">
            <div className="safety-radius-lg overflow-hidden tactile-shadow bg-ochre/10">
              <Image
                src={heroImage}
                alt="A parent and child sharing a storybook and tablet in a sunlit home library"
                className="w-full h-[60vh] lg:h-[72vh] object-cover"
                fittingType="fill"
              />
            </div>
            {/* floating safety chip */}
            <div className="absolute -bottom-6 -left-6 bg-card safety-radius px-6 py-5 tactile-shadow-soft max-w-[16rem]">
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-2xl bg-sage/15 text-sage flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" strokeWidth={1.75} />
                </span>
                <div>
                  <div className="text-sm font-semibold text-ink">COPPA-aligned</div>
                  <div className="text-xs text-ink/55">Privacy by design</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}