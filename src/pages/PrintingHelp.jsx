import React from "react";
import { Link } from "react-router-dom";
import { Printer, Paperclip, Palette, Smartphone, AlertCircle } from "lucide-react";
import { applySeo } from "@/lib/seo";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";

// What a grown-up needs to change in the printer dialog so a colouring page
// comes out the way it was drawn: the right paper, the full page, crisp lines.
const settings = [
  ["Paper size", "US Letter (8.5 × 11 in), or A4 outside the US", "The pages are laid out for Letter. A4 works, with a little more white at the edges."],
  ["Scale", "100% / Actual size", "Scaling down leaves the lines thin; scaling up crops the picture."],
  ["Margins", "Default, or None", "Wide margins shrink the drawing. Never choose Booklet."],
  ["Orientation", "Portrait", "Every colouring page is upright."],
  ["Pages per sheet", "1", "Two pages on one sheet makes every line half the size."],
  ["Print on both sides", "Off", "One side only, so markers and paint do not show through."],
  ["Colour", "Black & white", "The pages are line art, so black and white prints crisper and uses far less ink."],
  ["Quality", "Standard, or High for fine detail", "Draft is fine for large shapes and saves ink."],
];

const problems = [
  ["The edges are cut off", "Set Scale to Fit to page (or Shrink to fit), or switch Margins to None."],
  ["The lines look faint or broken", "Set Scale back to 100%, choose High quality, and print in black and white rather than grayscale."],
  ["The printer prints a blank sheet", "A page was ticked that has no picture. Open the page chooser and tick only the pages you want."],
  ["Two pages come out on one sheet", "Set Pages per sheet back to 1."],
  ["The paper curls or the ink smears", "Use 65–80 lb cardstock (176–216 gsm) for markers and paint, and let each sheet dry flat."],
];

export default function PrintingHelp() {
  React.useEffect(() => {
    applySeo({
      title: "Printing Help",
      description:
        "The printer settings that give the best colouring pages: paper size, scale, margins, single-sided printing and black and white.",
      path: "/printing-help",
    });
  }, []);

  const { setting, loading } = useSiteSetting();
  if (loading) return <PageLoader />;

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-pad py-10">
        <div className="max-w-3xl mx-auto">
          <p className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold uppercase tracking-wide text-primary">
            <Printer className="h-3.5 w-3.5" aria-hidden="true" /> Printing help
          </p>
          <h1 className="mt-4 text-4xl md:text-5xl font-extrabold text-foreground">
            Getting the best print
          </h1>
          <p className="mt-4 text-lg text-muted-foreground leading-relaxed">
            Every colouring book prints from your own printer, so the last few choices are yours:
            the paper, the size and whether it comes out in colour. Here is what to set.
          </p>

          <section className="mt-10">
            <h2 className="flex items-center gap-2 text-2xl font-bold text-foreground">
              <Palette className="h-5 w-5 text-primary" aria-hidden="true" /> The settings that matter
            </h2>
            <div className="mt-4 overflow-x-auto rounded-2xl border border-border">
              <table className="w-full text-left text-sm">
                <thead className="bg-secondary/60 text-foreground">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-bold">Setting</th>
                    <th scope="col" className="px-4 py-3 font-bold">Choose this</th>
                    <th scope="col" className="px-4 py-3 font-bold">Why</th>
                  </tr>
                </thead>
                <tbody>
                  {settings.map(([name, choice, why]) => (
                    <tr key={name} className="border-t border-border align-top">
                      <td className="px-4 py-3 font-semibold text-foreground">{name}</td>
                      <td className="px-4 py-3 text-foreground/80">{choice}</td>
                      <td className="px-4 py-3 text-muted-foreground">{why}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="mt-10">
            <h2 className="flex items-center gap-2 text-2xl font-bold text-foreground">
              <Paperclip className="h-5 w-5 text-primary" aria-hidden="true" /> Paper and ink
            </h2>
            <div className="mt-3 space-y-3 text-foreground/80 leading-relaxed">
              <p>
                Everyday copy paper of 20–24 lb (75–90 gsm) is perfect for crayons and pencils.
                For markers, paint or repeated use, choose cardstock of 65–80 lb (176–216 gsm) so the
                colour does not soak through.
              </p>
              <p>
                Black and white is the better choice for almost every page: the drawings are line
                art, and printing them without colour gives darker, cleaner lines and saves ink.
              </p>
            </div>
          </section>

          <section className="mt-10">
            <h2 className="text-2xl font-bold text-foreground">Choosing the pages</h2>
            <div className="mt-3 space-y-3 text-foreground/80 leading-relaxed">
              <p>
                Print on a book opens a page chooser. Every page is listed with a small picture of it,
                all of them ticked to begin with. Untick the pages you do not want, or use Select all
                and Clear, then choose Print. The print dialog opens with only those pages, and the
                cover and the how-to pages are never included.
              </p>
              <p>
                If you are already in your printer's own dialog, you can also type a range into its
                Pages field, for example <span className="font-semibold text-foreground">2-5</span> for
                the second to fifth page.
              </p>
            </div>
          </section>

          <section className="mt-10">
            <h2 className="flex items-center gap-2 text-2xl font-bold text-foreground">
              <Smartphone className="h-5 w-5 text-primary" aria-hidden="true" /> Printing from a phone or tablet
            </h2>
            <div className="mt-3 space-y-3 text-foreground/80 leading-relaxed">
              <p>
                On an iPhone or iPad, choose Print, then pick your AirPrint printer from the list at
                the top of the print preview and tap Print. On Android, choose your printer app or
                service from the same list.
              </p>
              <p>
                If the only option offered is Save as PDF, save the file and open it in your device's
                PDF viewer, then print it from there.
              </p>
            </div>
          </section>

          <section className="mt-10">
            <h2 className="flex items-center gap-2 text-2xl font-bold text-foreground">
              <AlertCircle className="h-5 w-5 text-primary" aria-hidden="true" /> If something prints wrong
            </h2>
            <div className="mt-4 space-y-3">
              {problems.map(([problem, fix]) => (
                <div key={problem} className="rounded-2xl border border-border bg-card p-4">
                  <p className="font-semibold text-foreground">{problem}</p>
                  <p className="mt-1 text-sm text-muted-foreground leading-relaxed">{fix}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="mt-10 rounded-2xl bg-secondary/50 p-6">
            <h2 className="text-xl font-bold text-foreground">Still stuck?</h2>
            <p className="mt-2 text-foreground/80 leading-relaxed">
              Tell us which book and page, and what came out of the printer. Write to{" "}
              <a href="mailto:contact@accesslabsapps.com" className="font-semibold text-primary underline underline-offset-2">
                contact@accesslabsapps.com
              </a>{" "}
              or use the{" "}
              <Link to="/contact" className="font-semibold text-primary underline underline-offset-2">
                contact page
              </Link>
              , and we will help you get it right.
            </p>
          </section>
        </div>
      </div>
    </PageShell>
  );
}