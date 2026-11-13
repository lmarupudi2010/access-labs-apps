import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import TranslationList from "@/components/translator/TranslationList";
import TranslationEditor from "@/components/translator/TranslationEditor";
import ReviewerAccessCard from "@/components/translator/ReviewerAccessCard";

const STATUS_TABS = [
  { id: "all", label: "All" },
  { id: "machine", label: "Needs review" },
  { id: "reviewed", label: "Reviewed" },
  { id: "published", label: "Published" },
];

// Where a translator works: pick a story, read the English beside the
// translation, fix the words, then mark it reviewed.
export default function TranslationStudio() {
  const { setting, loading: settingLoading } = useSiteSetting();
  const [loading, setLoading] = useState(true);
  const [allowed, setAllowed] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [rows, setRows] = useState([]);
  const [openId, setOpenId] = useState(null);
  const [status, setStatus] = useState("all");
  const [language, setLanguage] = useState("all");

  const load = useCallback(async () => {
    try {
      const res = await base44.functions.invoke("translationStudio", { action: "list" });
      setRows(res.data.translations || []);
      setIsAdmin(res.data.isAdmin === true);
      setAllowed(true);
    } catch (err) {
      if (err?.response?.status === 403) setAllowed(false);
      else setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const languageOptions = useMemo(() => {
    const seen = new Map();
    rows.forEach((row) => seen.set(row.language, row.languageLabel));
    return Array.from(seen.entries()).map(([code, label]) => ({ code, label }));
  }, [rows]);

  const visible = useMemo(
    () =>
      rows.filter(
        (row) =>
          (status === "all" || row.status === status) &&
          (language === "all" || row.language === language)
      ),
    [rows, status, language]
  );

  const needsReview = rows.filter((row) => row.status === "machine").length;

  if (settingLoading) return <PageLoader />;

  return (
    <PageShell
      setting={setting}
      seo={{
        title: "Translation studio",
        description: "Review translations side by side with the original story.",
        path: "/Translate",
      }}
    >
      <div className="container-pad mx-auto max-w-pad py-10">
        {openId ? (
          <TranslationEditor
            id={openId}
            onBack={() => setOpenId(null)}
            onChanged={load}
          />
        ) : (
          <>
            <header>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                For reviewers
              </p>
              <h1 className="mt-2 text-3xl font-extrabold text-foreground">Translation studio</h1>
              <p className="mt-2 max-w-2xl text-muted-foreground">
                Open a story to read the English original beside its translation, page by page. Edit the wording,
                save your changes, and mark the translation reviewed when it reads true.
              </p>
              {needsReview > 0 && (
                <p className="mt-3 text-sm font-semibold text-primary">
                  {needsReview} translation{needsReview === 1 ? "" : "s"} waiting for a read.
                </p>
              )}
            </header>

            {!allowed ? (
              <div className="mt-8 rounded-2xl border border-border bg-card p-6">
                <h2 className="text-lg font-bold text-foreground">You don’t have review access yet</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  An admin can add your account to the reviewer list; once they do, this page will show the
                  translations assigned to you.
                </p>
              </div>
            ) : loading ? (
              <div className="flex items-center gap-2 py-12 text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading translations…
              </div>
            ) : (
              <>
                <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap gap-2">
                    {STATUS_TABS.map((tab) => {
                      const active = status === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setStatus(tab.id)}
                          aria-pressed={active}
                          className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                            active
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border text-foreground/70 hover:text-foreground"
                          }`}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>
                  {languageOptions.length > 1 && (
                    <label className="flex items-center gap-2 text-sm text-muted-foreground">
                      Language
                      <select
                        value={language}
                        onChange={(e) => setLanguage(e.target.value)}
                        className="rounded-md border border-input bg-background px-2.5 py-1.5 text-sm text-foreground"
                      >
                        <option value="all">All</option>
                        {languageOptions.map((option) => (
                          <option key={option.code} value={option.code}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>

                <div className="mt-5">
                  {visible.length > 0 ? (
                    <TranslationList rows={visible} onOpen={setOpenId} />
                  ) : (
                    <p className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                      No translations match this view yet.
                    </p>
                  )}
                </div>

                {isAdmin && (
                  <div className="mt-8">
                    <ReviewerAccessCard />
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>
    </PageShell>
  );
}