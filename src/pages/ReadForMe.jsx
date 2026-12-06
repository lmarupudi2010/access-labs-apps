import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Headphones, Printer, GraduationCap, FileText, Volume2, Gauge } from "lucide-react";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import { applySeo } from "@/lib/seo";
import { VOICES } from "@/lib/voices";
import { SPEEDS } from "@/lib/readerSpeeds";
import ReadForMeTryIt from "@/components/readForMe/ReadForMeTryIt";

// What a Read for Me edition actually is, in plain words: a narrated,
// illustrated edition where one of five voices reads each page aloud while the
// child follows along, at one of three speeds, with the words highlighting as
// they are read.
export default function ReadForMe() {
  const { setting, loading } = useSiteSetting();

  React.useEffect(() => {
    applySeo({
      title: "What is a Read for Me edition?",
      description:
        "A Read for Me edition is a narrated, illustrated book: a voice reads each page aloud while your child follows along, in one of five voices and three speeds.",
      path: "/read-for-me",
    });
  }, []);

  if (loading) return <PageLoader />;

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-3xl py-12">
        <span className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-bold text-primary">
          <Headphones className="h-3.5 w-3.5" /> Read for Me
        </span>
        <h1 className="mt-4 font-display text-3xl font-extrabold leading-tight text-foreground md:text-4xl">
          What is a Read for Me edition?
        </h1>
        <p className="mt-4 text-lg text-foreground/80">
          A Read for Me edition is a narrated, illustrated book. A voice reads each page aloud while
          your child follows along with the words and pictures on the same page.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-border bg-card p-5">
            <Volume2 className="h-5 w-5 text-primary" aria-hidden="true" />
            <h2 className="mt-2 font-display text-lg font-extrabold text-foreground">
              Five voices
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {VOICES.map((voice) => voice.label).join(", ")}. Pick the one your child likes and it
              stays for the next book too.
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-5">
            <Gauge className="h-5 w-5 text-primary" aria-hidden="true" />
            <h2 className="mt-2 font-display text-lg font-extrabold text-foreground">
              Three speeds
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {SPEEDS.map((speed) => `${speed.label} (${speed.sub})`).join("; ")}.
            </p>
          </div>
        </div>

        <ReadForMeTryIt />

        <section className="mt-8 rounded-2xl border border-border bg-secondary/40 p-5">
          <h2 className="font-display text-lg font-extrabold text-foreground">
            Following along
          </h2>
          <p className="mt-1.5 text-sm text-foreground/85">
            As the voice reads, the words on the page highlight along with it, so a child can hear a
            word and see it at the same moment. A page with no recorded timing simply plays without
            highlighting rather than guessing.
          </p>
        </section>

        <section className="mt-8">
          <h2 className="font-display text-xl font-extrabold text-foreground">Also in every edition</h2>
          <ul className="mt-3 space-y-2 text-sm text-foreground/85">
            <li className="flex gap-2">
              <FileText className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              The same illustrated pages as the printed book, one page at a time.
            </li>
            <li className="flex gap-2">
              <Headphones className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              Play, pause and turn pages yourself, or let it read on.
            </li>
            <li className="flex gap-2">
              <Printer className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              Read on a phone, tablet or computer in any web browser.
            </li>
          </ul>
        </section>

        <div className="mt-10 flex flex-wrap gap-3">
          <Link
            to="/books"
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            Find a book to read <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            to="/teachers"
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-5 py-3 text-sm font-semibold text-foreground hover:border-primary/40"
          >
            <GraduationCap className="h-4 w-4" /> Using it in a classroom
          </Link>
        </div>
      </div>
    </PageShell>
  );
}