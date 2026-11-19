import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, Save, Search } from "lucide-react";
import { base44 } from "@/api/base44Client";
import PageShell from "@/components/layout/PageShell";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import { SITE_LANGUAGES } from "@/lib/siteLanguage";
import { SITE_STRING_KEYS, builtInLabel } from "@/lib/siteStrings";
import LabelRow from "@/components/translator/LabelRow";

// English is the original the site is written in, so it is never edited here.
const EDIT_LANGUAGES = SITE_LANGUAGES.filter((lang) => lang.id !== "en");

// Where a translator works on the site's own interface labels: every string the
// menus, buttons and footer show, with the wording the file already carries and
// a field for their own. A saved label is used by the site ahead of the file.
export default function SiteLabels() {
  const { setting } = useSiteSetting();
  const [checking, setChecking] = useState(true);
  const [allowed, setAllowed] = useState(false);
  const [assigned, setAssigned] = useState([]);
  const [language, setLanguage] = useState(EDIT_LANGUAGES[0].id);
  const [saved, setSaved] = useState({});
  const [values, setValues] = useState({});
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    base44.auth
      .me()
      .then((user) => {
        const mayEdit =
          user?.role === "admin" || user?.role === "translator" || user?.translator === true;
        setAllowed(mayEdit);
        const languages = Array.isArray(user?.translatorLanguages)
          ? user.translatorLanguages.filter(Boolean)
          : [];
        setAssigned(languages);
        if (languages.length > 0) {
          const first = EDIT_LANGUAGES.find((lang) => languages.includes(lang.id));
          if (first) setLanguage(first.id);
        }
      })
      .catch(() => setAllowed(false))
      .finally(() => setChecking(false));
  }, []);

  const load = useCallback(async (lang) => {
    setLoading(true);
    const result = await base44.entities.SiteLabel
      .filter({ language: lang }, { limit: 500 })
      .catch(() => []);
    const rows = Array.isArray(result) ? result : result?.items || [];
    const overrides = {};
    rows.forEach((row) => {
      if (row?.key && row.value) overrides[row.key] = row.value;
    });
    const next = {};
    SITE_STRING_KEYS.forEach((key) => {
      next[key] = overrides[key] || builtInLabel(lang, key) || "";
    });
    setSaved(overrides);
    setValues(next);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (allowed) load(language);
  }, [allowed, language, load]);

  const changed = useMemo(
    () =>
      SITE_STRING_KEYS.filter((key) => {
        const now = (values[key] || "").trim();
        const before = (saved[key] || builtInLabel(language, key) || "").trim();
        return now !== before;
      }),
    [values, saved, language]
  );

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return SITE_STRING_KEYS;
    return SITE_STRING_KEYS.filter(
      (key) =>
        key.toLowerCase().includes(term) || (values[key] || "").toLowerCase().includes(term)
    );
  }, [query, values]);

  const filled = useMemo(
    () => SITE_STRING_KEYS.filter((key) => (saved[key] || builtInLabel(language, key) || "").trim()).length,
    [saved, language]
  );

  const save = async () => {
    if (changed.length === 0) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await base44.functions.invoke("siteLabels", {
        action: "save",
        language,
        labels: changed.map((key) => ({ key, value: values[key] || "" })),
      });
      await load(language);
      const count = response?.data?.saved ?? 0;
      const cleared = response?.data?.cleared ?? 0;
      setMessage(
        `${count} label${count === 1 ? "" : "s"} saved${cleared ? `, ${cleared} put back to the file` : ""}.`
      );
    } catch (err) {
      setMessage(err?.response?.data?.error || "Could not save the labels. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const languages = assigned.length > 0
    ? EDIT_LANGUAGES.filter((lang) => assigned.includes(lang.id))
    : EDIT_LANGUAGES;

  return (
    <PageShell
      setting={setting}
      seo={{
        title: "Site labels",
        description: "Update the wording of the site's menus, buttons and footer in each language.",
        path: "/translate/labels",
      }}
    >
      <div className="container-pad mx-auto max-w-pad py-10">
        <header>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            For translators
          </p>
          <h1 className="mt-2 text-3xl font-extrabold text-foreground">Site labels</h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            Every menu, button and footer line the site shows. Edit the wording, then save. A saved label
            replaces the one built into the site, and clearing a field puts the built-in wording back.
          </p>
        </header>

        {checking ? (
          <div className="flex items-center gap-2 py-12 text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Checking your access…
          </div>
        ) : !allowed ? (
          <div className="mt-8 rounded-2xl border border-border bg-card p-6">
            <h2 className="text-lg font-bold text-foreground">You don’t have translator access yet</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              An admin can set your account's role to translator; once they do, this page will list the
              labels you can edit.
            </p>
          </div>
        ) : (
          <>
            <div className="mt-6 flex flex-wrap gap-2">
              {languages.map((lang) => {
                const active = language === lang.id;
                return (
                  <button
                    key={lang.id}
                    type="button"
                    onClick={() => setLanguage(lang.id)}
                    aria-pressed={active}
                    className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border text-foreground/70 hover:text-foreground"
                    }`}
                  >
                    {lang.native}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <label className="relative block w-full sm:max-w-xs">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <span className="sr-only">Search labels</span>
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search a label…"
                  className="w-full rounded-xl border border-border bg-card py-2 pl-9 pr-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </label>
              <div className="flex items-center gap-3">
                <span className="text-sm text-muted-foreground">
                  {filled} of {SITE_STRING_KEYS.length} worded
                </span>
                <button
                  type="button"
                  onClick={save}
                  disabled={busy || changed.length === 0}
                  className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground disabled:opacity-50"
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  {changed.length > 0 ? `Save ${changed.length} change${changed.length === 1 ? "" : "s"}` : "Save changes"}
                </button>
              </div>
            </div>

            {message && <p className="mt-3 text-sm font-semibold text-primary">{message}</p>}

            {loading ? (
              <div className="flex items-center gap-2 py-12 text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading labels…
              </div>
            ) : (
              <div className="mt-5 overflow-hidden rounded-2xl border border-border bg-card">
                {visible.length === 0 ? (
                  <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                    No label matches “{query}”.
                  </p>
                ) : (
                  <div className="divide-y divide-border">
                    {visible.map((key) => (
                      <LabelRow
                        key={key}
                        label={key}
                        value={values[key] || ""}
                        builtIn={builtInLabel(language, key)}
                        changed={changed.includes(key)}
                        onChange={(value) => setValues((current) => ({ ...current, [key]: value }))}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </PageShell>
  );
}