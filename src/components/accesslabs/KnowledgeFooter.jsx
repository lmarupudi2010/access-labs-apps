import React from "react";
import { ShieldCheck, Palette, BookMarked, Mail, ArrowRight } from "lucide-react";

const columns = [
  {
    icon: ShieldCheck,
    title: "The Safety Pledge",
    accent: "sage",
    text: "No third-party trackers. No behavioral ads. No data sold, ever. Every app is built COPPA-aligned and audited by parents first.",
    links: ["Privacy Policy", "Data Principles", "Parental Controls"],
  },
  {
    icon: Palette,
    title: "The Creative Mission",
    accent: "ochre",
    text: "We make tools that end in making — open-ended studios and stories that leave room for the child's own imagination to finish the sentence.",
    links: ["Our Story", "Illustrators", "Made with Educators"],
  },
  {
    icon: BookMarked,
    title: "The Resource Hub",
    accent: "clay",
    text: "Free printables, reading guides, and calm-tech essays. A growing library for parents who want substance over noise.",
    links: ["Free Printables", "Reading Guides", "Calm Tech Blog"],
  },
];

const accentMap = {
  sage: { bg: "bg-sage/10", text: "text-sage" },
  ochre: { bg: "bg-ochre/15", text: "text-ochre" },
  clay: { bg: "bg-clay/10", text: "text-clay" },
};

export default function KnowledgeFooter() {
  return (
    <footer id="pledge" className="relative bg-ink text-canvas">
      {/* breadcrumb trail */}
      <div className="border-b border-canvas/10">
        <div className="peripheral-pad py-5 flex items-center gap-3 text-xs text-canvas/50 overflow-x-auto hide-scrollbar">
          <span className="text-ochre font-semibold">Home</span>
          <span className="opacity-40">/</span>
          <span>Collection</span>
          <span className="opacity-40">/</span>
          <span>Printables</span>
          <span className="opacity-40">/</span>
          <span>Safety Pledge</span>
          <span className="opacity-40">/</span>
          <span className="whitespace-nowrap">You are here</span>
        </div>
      </div>

      {/* three-column knowledge base */}
      <div className="peripheral-pad py-20">
        <div className="grid md:grid-cols-3 gap-10 lg:gap-14">
          {columns.map((c) => {
            const a = accentMap[c.accent];
            const Icon = c.icon;
            return (
              <div key={c.title} className="flex flex-col">
                <span className={`w-12 h-12 rounded-2xl ${a.bg} ${a.text} flex items-center justify-center mb-6`}>
                  <Icon className="w-6 h-6" strokeWidth={1.75} />
                </span>
                <h3 className="font-display text-2xl font-600 mb-3">{c.title}</h3>
                <p className="text-canvas/65 leading-relaxed mb-6">{c.text}</p>
                <ul className="space-y-2.5 mt-auto">
                  {c.links.map((l) => (
                    <li key={l}>
                      <a
                        href="#"
                        className="inline-flex items-center gap-2 text-sm text-canvas/75 hover:text-ochre transition-colors group"
                      >
                        <ArrowRight className="w-3.5 h-3.5 opacity-0 -ml-5 group-hover:opacity-100 group-hover:ml-0 transition-all" />
                        {l}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        {/* newsletter */}
        <div className="mt-16 pt-12 border-t border-canvas/10 grid md:grid-cols-2 gap-8 items-center">
          <div>
            <h4 className="font-display text-3xl font-600 leading-tight">
              One calm email a month.
            </h4>
            <p className="text-canvas/60 mt-2">
              New printables, book releases, and quiet ideas for family time.
            </p>
          </div>
          <form
            onSubmit={(e) => e.preventDefault()}
            className="flex items-center gap-3"
          >
            <div className="flex-1 flex items-center gap-3 px-5 py-4 rounded-full bg-canvas/5 border border-canvas/15">
              <Mail className="w-5 h-5 text-canvas/40" />
              <input
                type="email"
                required
                placeholder="you@home.com"
                className="bg-transparent outline-none text-canvas placeholder:text-canvas/40 w-full"
              />
            </div>
            <button className="px-6 py-4 rounded-full bg-clay text-canvas font-semibold hover:bg-ochre hover:text-ink transition-colors whitespace-nowrap">
              Subscribe
            </button>
          </form>
        </div>
      </div>

      {/* bottom bar */}
      <div className="border-t border-canvas/10">
        <div className="peripheral-pad py-8 flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-canvas/50">
          <div className="flex items-center gap-3">
            <span className="w-8 h-8 rounded-xl bg-canvas/10 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4 text-ochre" />
            </span>
            <span className="font-display text-lg font-600 text-canvas">Access Labs Apps</span>
          </div>
          <p>© {new Date().getFullYear()} Access Labs Apps. Made for childhood.</p>
          <div className="flex items-center gap-5">
            <a href="#" className="hover:text-canvas transition-colors">Terms</a>
            <a href="#" className="hover:text-canvas transition-colors">Privacy</a>
            <a href="#" className="hover:text-canvas transition-colors">Contact</a>
          </div>
        </div>
      </div>
    </footer>
  );
}