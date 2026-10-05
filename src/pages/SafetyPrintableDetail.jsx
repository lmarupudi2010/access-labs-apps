import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ChevronRight, FileText, KeyRound, Languages, Pencil } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { Image } from "@/components/ui/image";
import SafetyDownloadButton from "@/components/safety/SafetyDownloadButton";
import SafetyRelatedBooks from "@/components/safety/SafetyRelatedBooks";
import ReviewSection from "@/components/reviews/ReviewSection";
import useCountryContext from "@/hooks/useCountryContext";
import { sanitizeHtml } from "@/lib/sanitize";
import { resolveSlots, fillTemplate, buildFooter } from "@/lib/safetyTemplate";
import { applySeo } from "@/lib/seo";
import {
  PRINT_TIPS,
  SP_MODES,
  SP_PAPERS,
  SP_VARIANTS,
  SP_LANGUAGES,
  ageBadgeLabel,
  anyVariant,
  audienceLabel,
  formatLabel,
  hasVariant,
  hazardLabel,
  languageOf,
  langCodeOf,
  scopeLabel,
  trafficLabel,
  variantKey,
} from "@/lib/safetyPrintables";

// Upserts hreflang alternate links for a safety printable. One entry per language
// the sheet is offered in (here, the record's own language) plus x-default, so
// search engines see the localised versions. Stale entries are cleared each run.
function applyHreflang(path, langCode) {
  if (typeof document === "undefined") return;
  document.head.querySelectorAll("link[data-safety-hreflang]").forEach((el) => el.remove());
  const origin = window.location.origin;
  const add = (hreflang, href) => {
    const el = document.createElement("link");
    el.setAttribute("rel", "alternate");
    el.setAttribute("hreflang", hreflang);
    el.setAttribute("href", href);
    el.setAttribute("data-safety-hreflang", "1");
    document.head.appendChild(el);
  };
  add(langCode, `${origin}${path}`);
  add("x-default", `${origin}${path}`);
}

// Public page for one safety printable: large preview, paper and colour toggles,
// the download for the chosen version, the parent guide, print tips and any
// related books. A download button is only ever shown for a version whose PDF
// really exists. The title is country-aware for universal emergency sheets.
export default function SafetyPrintableDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { setting, loading: settingLoading } = useSiteSetting();
  const ctx = useCountryContext();
  const [record, setRecord] = useState(null);
  const [status, setStatus] = useState("loading");
  const [paper, setPaper] = useState("a4");
  const [mode, setMode] = useState("colour");
  const [langChoice, setLangChoice] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get("lang") || ctx.language || "English";
  });

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    base44.entities.SafetyPrintable
      .filter({ slug }, "-created_date", 5)
      .then((rows) => {
        if (cancelled) return;
        const found = (rows || []).find((row) => row.status === "published");
        if (!found) {
          setStatus("notfound");
          return;
        }
        setRecord(found);
        setStatus("found");
      })
      .catch(() => {
        if (!cancelled) setStatus("notfound");
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  // Country-aware SEO + hreflang, recomputed when the record or the visitor's
  // country settles. Only universal emergency sheets get the "(Country, number)"
  // suffix — country-specific posters already name their country in the title.
  useEffect(() => {
    if (status !== "found" || !record) return;
    const path = `/safety-printables/${record.slug}`;
    const isEmergency = record.category === "Emergency & Contacts";
    const firstNumber = (ctx.emergencyNumbers || [])[0];
    const suffix =
      isEmergency && record.scope === "universal" && firstNumber
        ? ` (${ctx.current?.label || ""}, ${firstNumber.value})`
        : "";
    applySeo({
      title: `${record.title}${suffix} — free printable`,
      description: record.description,
      image: record.preview_image,
      path,
      type: "article",
    });
    applyHreflang(path, langCodeOf(record));
  }, [status, record, ctx.current, ctx.emergencyNumbers]);

  // Keep the paper default in step with the visitor's country until they pick one.
  useEffect(() => {
    setPaper((prev) => (prev === "a4" || prev === "letter" ? ctx.paperSize : prev));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctx.paperSize]);

  const chooseLanguage = (value) => {
    setLangChoice(value);
    ctx.setLanguage(value);
    const params = new URLSearchParams(window.location.search);
    params.set("lang", value);
    navigate(`${window.location.pathname}?${params.toString()}`, { replace: true });
  };

  if (settingLoading || status === "loading") return <PageLoader />;

  if (status === "notfound" || !record) {
    return (
      <PageShell setting={setting}>
        <div className="container-pad mx-auto max-w-pad py-16">
          <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center">
            <h1 className="text-2xl font-extrabold text-foreground">Printable not found</h1>
            <p className="mt-2 text-muted-foreground">
              It may have been renamed, or the link is out of date.
            </p>
            <Link
              to="/safety-printables"
              className="mt-5 inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" /> All safety printables
            </Link>
          </div>
        </div>
      </PageShell>
    );
  }

  const key = variantKey(paper, mode);
  const hasFile = hasVariant(record, key);
  const fileExists = anyVariant(record);
  const firstAvailable = SP_VARIANTS.find((variant) => hasVariant(record, variant.key));
  const slots = resolveSlots(ctx);
  const guide = sanitizeHtml(fillTemplate(record.parent_guide || "", slots));
  const filledDescription = fillTemplate(record.description || "", slots);
  const footerLine = buildFooter(record.title, record.age_band, ctx);
  const downloads = Number(record.download_count || 0);
  const isArabic = languageOf(record) === "Arabic";
  const scriptFont =
    {
      Hindi: "font-deva",
      Telugu: "font-telugu",
      Arabic: "font-arabic",
      Chinese: "font-cjk",
    }[languageOf(record)] || "";
  const trafficMismatch =
    record.traffic_side_variant &&
    record.traffic_side_variant !== "none" &&
    ctx.trafficSide &&
    ctx.trafficSide !== record.traffic_side_variant;

  return (
    <PageShell setting={setting}>
      <article
        className="container-pad mx-auto max-w-pad py-10"
        dir={isArabic ? "rtl" : "ltr"}
      >
        <nav className="flex items-center gap-1.5 text-sm text-muted-foreground mb-6 flex-wrap">
          <Link to="/" className="hover:text-primary">Home</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <Link to="/safety-printables" className="hover:text-primary">Safety Printables</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-foreground font-medium truncate max-w-[240px]">{record.title}</span>
        </nav>

        <div className="grid md:grid-cols-[340px_1fr] gap-10">
          <div className="rounded-2xl overflow-hidden bg-muted soft-shadow">
            {record.preview_image ? (
              <Image
                src={record.preview_image}
                alt={record.title}
                className="w-full h-auto object-contain"
                fittingType="fit"
              />
            ) : (
              <div className="w-full aspect-[3/4] flex items-center justify-center text-muted-foreground/40">
                <FileText className="w-12 h-12" strokeWidth={1.5} />
              </div>
            )}
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              {record.category ? (
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary">
                  {record.category}
                </span>
              ) : null}
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-muted text-muted-foreground">
                {ageBadgeLabel(record)}
              </span>
              {languageOf(record) !== "English" ? (
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary">
                  {languageOf(record)}
                </span>
              ) : null}
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-muted text-muted-foreground">
                {formatLabel(record.format)}
              </span>
              {record.scope && record.scope !== "universal" ? (
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-muted text-muted-foreground">
                  {scopeLabel(record.scope)}
                </span>
              ) : null}
              {(record.hazards || []).map((h) => (
                <span key={h} className="px-3 py-1 rounded-full text-xs font-bold bg-accent/10 text-coral">
                  {hazardLabel(h)}
                </span>
              ))}
              {record.audience ? (
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-muted text-muted-foreground">
                  For {audienceLabel(record.audience).toLowerCase()}s
                </span>
              ) : null}
              {record.is_weekly_free ? (
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-coral/10 text-coral">
                  This week's free printable
                </span>
              ) : null}
            </div>

            <h1 className={`mt-4 font-display text-3xl md:text-4xl font-extrabold text-foreground leading-tight ${scriptFont}`}>
              {record.title}
            </h1>
            {filledDescription ? (
              <p className={`mt-3 text-foreground/80 leading-relaxed whitespace-pre-wrap ${scriptFont}`}>
                {filledDescription}
              </p>
            ) : null}

            {trafficMismatch ? (
              <p className="mt-3 text-sm text-muted-foreground">
                This sheet is drawn for {trafficLabel(record.traffic_side_variant).toLowerCase()}.
                Your country drives on the {ctx.trafficSide} side, so the road layout may look
                different — the safety ideas still apply.
              </p>
            ) : null}

            {/* Language switcher: sets the site's preferred language (stored in
                this browser) and declares hreflang for the available versions. */}
            <div className="mt-5 inline-flex items-center gap-2">
              <Languages className="w-4 h-4 text-primary" />
              <label htmlFor="sp-language" className="text-sm font-semibold text-foreground">
                Language
              </label>
              <select
                id="sp-language"
                value={langChoice}
                onChange={(e) => chooseLanguage(e.target.value)}
                className="px-3 py-2 rounded-xl border border-border bg-card text-sm font-semibold text-foreground focus:border-primary outline-none"
              >
                {SP_LANGUAGES.map((l) => (
                  <option key={l.value} value={l.value}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>

            {fileExists ? (
              <div className="mt-6 space-y-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground mb-2">
                    Paper size
                  </p>
                  <div className="inline-flex rounded-xl border border-border overflow-hidden">
                    {SP_PAPERS.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => setPaper(option.value)}
                        aria-pressed={paper === option.value}
                        className={`px-4 py-2.5 text-sm font-semibold transition-colors ${
                          paper === option.value
                            ? "bg-primary text-primary-foreground"
                            : "bg-card text-foreground hover:bg-muted"
                        }`}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground mb-2">
                    Ink
                  </p>
                  <div className="inline-flex rounded-xl border border-border overflow-hidden">
                    {SP_MODES.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => setMode(option.value)}
                        aria-pressed={mode === option.value}
                        className={`px-4 py-2.5 text-sm font-semibold transition-colors ${
                          mode === option.value
                            ? "bg-primary text-primary-foreground"
                            : "bg-card text-foreground hover:bg-muted"
                        }`}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}

            <div className="mt-6 flex flex-wrap items-start gap-3">
              {hasFile ? (
                <SafetyDownloadButton
                  record={record}
                  variant={key}
                  label={`Download ${paper === "letter" ? "US Letter" : "A4"} · ${
                    mode === "bw" ? "Ink-saver" : "Colour"
                  }`}
                />
              ) : null}

              {record.is_fillable ? (
                <Link
                  to={`/safety-printables/fill/${record.slug}`}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-primary/30 text-primary font-semibold hover:bg-primary/10 transition-colors"
                >
                  <Pencil className="w-4 h-4" /> Fill it in and print now
                </Link>
              ) : null}

              {record.answer_key_pdf ? (
                <a
                  href={record.answer_key_pdf}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-border text-foreground font-semibold hover:bg-muted transition-colors"
                >
                  <KeyRound className="w-4 h-4" /> Answer key
                </a>
              ) : null}

              {!hasFile && !record.is_fillable ? (
                <span className="inline-flex items-center px-5 py-3 rounded-xl bg-muted text-muted-foreground font-semibold">
                  Print-at-home PDF coming soon
                </span>
              ) : null}
            </div>

            {fileExists && !hasFile ? (
              <p className="mt-3 text-sm text-muted-foreground">
                That version isn't available yet.{" "}
                {firstAvailable ? `${firstAvailable.label} is ready now.` : ""}
              </p>
            ) : null}

            {downloads > 0 ? (
              <p className="mt-3 text-xs font-semibold text-muted-foreground">
                Downloaded {downloads} {downloads === 1 ? "time" : "times"}
              </p>
            ) : null}
          </div>
        </div>

        {guide ? (
          <section className="mt-14 max-w-3xl">
            <h2 className="font-display text-2xl font-extrabold text-foreground mb-4">
              How to use this with your child
            </h2>
            <div className={`rich-body ${scriptFont}`} dangerouslySetInnerHTML={{ __html: guide }} />
          </section>
        ) : null}

        <section className="mt-12 max-w-3xl">
          <h2 className="font-display text-2xl font-extrabold text-foreground mb-4">
            Print tips
          </h2>
          <ul className="space-y-2">
            {PRINT_TIPS.map((tip) => (
              <li key={tip} className="flex items-start gap-2.5 text-foreground/80">
                <span className="mt-2 w-1.5 h-1.5 rounded-full bg-accent shrink-0" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </section>

        <SafetyRelatedBooks bookIds={record.related_books} />

        {/* Reviews are keyed to this exact sheet, so each safety printable
            collects its own feedback and nothing leaks between sheets. */}
        <ReviewSection targetType="SafetyPrintable" targetId={record.id} />

        <p className="mt-10 text-xs text-muted-foreground border-t border-border pt-4">
          {footerLine}
        </p>

        <div className="mt-6">
          <Link
            to="/safety-printables"
            className="inline-flex items-center gap-1.5 text-primary font-semibold"
          >
            <ArrowLeft className="w-4 h-4" /> Back to all safety printables
          </Link>
        </div>
      </article>
    </PageShell>
  );
}