import React from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import PageShell from "@/components/layout/PageShell";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import ColoringCanvas from "@/components/coloring/ColoringCanvas";
import {
  COLORING_PACKS_CATALOG,
  COLORING_PACKS_PATH,
  COLORING_PILOT,
  coloringPackPagePath,
  findPilotPage,
} from "@/lib/coloringPilot";

// Print → Coloring packs. The shelf opens My First Colors on the screen.
// A picture opens the fill canvas. Nothing is downloaded.
export default function ColoringPacksPage() {
  const { picture } = useParams();
  const { setting } = useSiteSetting();
  const page = picture ? findPilotPage(picture) : null;

  if (picture && !page) {
    return (
      <PageShell
        setting={setting}
        seo={{
          title: "Coloring page not found",
          description: "That coloring page is not in this pack.",
          path: `${COLORING_PACKS_PATH}/${picture}`,
        }}
      >
        <div className="container-pad mx-auto max-w-pad py-10">
          <h1 className="font-display text-3xl font-extrabold text-foreground">Coloring page not found</h1>
          <Link to={COLORING_PACKS_PATH} className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
            <ArrowLeft className="h-4 w-4" /> Back to coloring packs
          </Link>
        </div>
      </PageShell>
    );
  }

  if (page) {
    return (
      <PageShell
        setting={setting}
        hideFooter
        seo={{
          title: `${COLORING_PILOT.title}, picture ${page.number}`,
          description: `Color the ${page.title.toLowerCase()} on the screen. Pick a color and tap the picture.`,
          path: coloringPackPagePath(page.number),
        }}
      >
        <div className="container-pad mx-auto max-w-pad py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              to={COLORING_PACKS_PATH}
              className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary"
            >
              <ArrowLeft className="h-4 w-4" /> {COLORING_PILOT.title}
            </Link>
            <p className="text-sm font-semibold text-muted-foreground">
              Picture {page.number} · {page.title}
            </p>
          </div>
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1" aria-label="Pictures in this pack">
            {COLORING_PILOT.pages.map((item) => (
              <Link
                key={item.number}
                to={coloringPackPagePath(item.number)}
                aria-current={item.number === page.number ? "page" : undefined}
                aria-label={`Picture ${item.number}, ${item.title}`}
                className={`inline-flex h-11 min-w-11 items-center justify-center rounded-xl border px-3 text-sm font-bold ${
                  item.number === page.number
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-foreground"
                }`}
              >
                {item.number}
              </Link>
            ))}
          </div>
          <div className="mt-4">
            <ColoringCanvas
              key={page.src}
              lineArtUrl={page.src}
              title={`${COLORING_PILOT.title}, ${page.title}`}
            />
          </div>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell
      setting={setting}
      seo={{
        title: "Coloring packs",
        description: "Color My First Colors on the screen. Pick a color and tap the picture. No download.",
        path: COLORING_PACKS_PATH,
      }}
    >
      <div className="container-pad mx-auto max-w-pad py-8">
        <p className="text-xs font-bold uppercase tracking-wide text-primary">Color on the screen</p>
        <h1 className="mt-2 font-display text-3xl font-extrabold text-foreground md:text-4xl">
          {COLORING_PILOT.title}
        </h1>
        <p className="mt-2 max-w-xl text-muted-foreground">
          {COLORING_PILOT.ages}. Pick a picture, pick a color, and tap to fill. The lines stay put. Nothing downloads.
        </p>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {COLORING_PILOT.pages.map((item) => (
            <Link
              key={item.number}
              to={coloringPackPagePath(item.number)}
              className="overflow-hidden rounded-2xl border border-border bg-card text-left transition-colors hover:border-primary/50"
            >
              <div className="aspect-[3/4] bg-white">
                <img
                  src={item.src}
                  alt={`${item.title}, picture ${item.number}`}
                  className="h-full w-full object-contain"
                />
              </div>
              <span className="block px-3 py-3 text-sm font-bold text-foreground">
                {item.number}. {item.title}
              </span>
            </Link>
          ))}
        </div>

        <p className="mt-8 text-sm text-muted-foreground">
          This pack colors on the screen. The other coloring packs are still here to look through.{" "}
          <Link to={COLORING_PACKS_CATALOG} className="font-semibold text-primary">
            See the other coloring packs
          </Link>
          .
        </p>
      </div>
    </PageShell>
  );
}
