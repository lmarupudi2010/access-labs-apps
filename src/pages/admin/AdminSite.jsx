import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { Loader2, Save } from "lucide-react";
import AdminField from "@/components/admin/AdminField";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/lib/AuthContext";
import ClassroomPlanFields from "@/components/admin/ClassroomPlanFields";

const GROUPS = [
  {
    title: "Hero",
    fields: [
      { name: "heroEyebrow", label: "Hero Eyebrow", type: "text" },
      { name: "heroHeadline", label: "Hero Headline", type: "text" },
      { name: "heroHighlight", label: "Hero Highlight", type: "text", helper: "Part of the headline to highlight in amber" },
      {
        name: "heroSubtext",
        label: "Hero Subtext",
        type: "textarea",
        helper: "Leave blank to show the counted sentence. {stories} is replaced with the live book count; any other token is never printed.",
      },
    ],
  },
  {
    title: "Author",
    fields: [
      { name: "authorSectionTitle", label: "Author Section Title", type: "text" },
      { name: "authorName", label: "Author Name", type: "text" },
      { name: "authorRole", label: "Author Role", type: "text" },
      { name: "authorAgeRange", label: "Age Range", type: "text" },
      { name: "authorBio", label: "Author Bio", type: "textarea" },
      { name: "authorCredentials", label: "Author Credentials", type: "textarea", helper: "Shown on the author page as trust cards. One per line, format: Label: detail" },
      { name: "authorFeatures", label: "Author Features", type: "textarea", helper: "One per line, format: Title: description" },
    ],
  },
  {
    title: "Section Titles",
    fields: [
      { name: "appsSectionTitle", label: "Apps Section Title", type: "text" },
      { name: "booksSectionTitle", label: "Books Section Title", type: "text" },
      { name: "digitalSectionTitle", label: "Digital Section Title", type: "text" },
      { name: "printablesSectionTitle", label: "Printables Section Title", type: "text" },
      { name: "blogSectionTitle", label: "Blog Section Title", type: "text" },
      { name: "trustBar", label: "Trust Bar", type: "text", helper: "Separate items with ·" },
    ],
  },
  {
    title: "Contact & Social",
    fields: [
      { name: "contactEmail", label: "Contact Email", type: "text" },
      { name: "contactPhone", label: "Contact Phone", type: "text" },
      {
        name: "contactLocation",
        label: "Business city (optional)",
        type: "text",
        helper:
          "TO CONFIRM: no city or postal address has been supplied. Leave this empty — the site then prints a Contact line with the email address only, and never calls it an address. Anything saved here is printed in the footer and in the Privacy Policy as the business location.",
      },
      { name: "facebookUrl", label: "Facebook URL", type: "text" },
      { name: "instagramUrl", label: "Instagram URL", type: "text" },
      { name: "linkedinUrl", label: "LinkedIn URL", type: "text" },
      { name: "youtubeUrl", label: "YouTube URL", type: "text" },
    ],
  },
  {
    // Both of these are open items: nothing is claimed on the site until they
    // are filled in, and the switch stays off until we ship paperbacks ourselves.
    title: "Nutrition review & paperback fulfilment",
    fields: [
      {
        name: "nutritionReviewerName",
        label: "Nutrition reviewer name (TO CONFIRM)",
        type: "text",
        helper:
          "Leave empty — no reviewer has been supplied. The site shows 'Reviewed by <name>' only when this and the review date are both filled in.",
      },
      {
        name: "nutritionReviewedOn",
        label: "Nutrition review date (TO CONFIRM)",
        type: "date",
        helper: "Shown with the reviewer's name only when both are set.",
      },
      {
        name: "directPaperbackFulfilment",
        label: "Direct paperback fulfilment (TO CONFIRM)",
        type: "boolean",
        helper:
          "Off: no shipping offer is shown anywhere. Switch on only once Access Labs Apps ships paperbacks itself — paperbacks sell through Amazon today.",
      },
    ],
  },
  {
    title: "Site Banner",
    fields: [
      {
        name: "bannerEnabled",
        label: "Show the offer banner",
        type: "boolean",
        helper: "The strip above the header on every page. Hidden on the code page, the reader, a class screen and checkout.",
      },
      {
        name: "bannerText",
        label: "Banner Text",
        type: "text",
        helper: "Leave blank for the standard seven-day wording.",
      },
      {
        name: "bannerCtaLabel",
        label: "Banner Link Label",
        type: "text",
        helper: "Leave blank for “Redeem your code”.",
      },
      {
        name: "bannerCode",
        label: "Prefilled Code",
        type: "text",
        helper: "Optional. The banner's link opens the code page with this code already filled in.",
      },
      {
        name: "bannerEndsOn",
        label: "Banner Last Day",
        type: "date",
        helper: "Optional. The banner stops showing after this day; leave empty to keep it until switched off.",
      },
    ],
  },
  {
    title: "Footer",
    fields: [{ name: "footerBlurb", label: "Footer Blurb", type: "textarea" }],
  },
];

export default function AdminSite() {
  const { toast } = useToast();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [id, setId] = useState(null);
  const [values, setValues] = useState({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    base44.entities.SiteSetting
      .list()
      .then((rows) => {
        const rec = rows[0];
        if (rec) {
          setId(rec.id);
          setValues(rec);
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const set = (name, v) => setValues((p) => ({ ...p, [name]: v }));

  const save = async (ev) => {
    ev.preventDefault();
    setSubmitting(true);
    try {
      if (id) {
        await base44.entities.SiteSetting.update(id, values);
      } else {
        const created = await base44.entities.SiteSetting.create(values);
        setId(created.id);
      }
      toast({ title: "Site settings saved", description: "The live site has been updated." });
    } catch (e) {
      toast({ title: "Save failed", description: e.message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="p-8 max-w-3xl">
      <h1 className="text-2xl font-extrabold text-foreground mb-1">Site Settings</h1>
      <p className="text-muted-foreground mb-8">Changes here update the live site instantly.</p>
      <div className="mb-8 rounded-xl border border-accent/40 bg-accent/10 p-4 text-sm text-foreground">
        <p className="font-bold">TO CONFIRM: dietitian credit name and credentials</p>
        <p className="mt-1 text-muted-foreground">
          No person is named anywhere on the site, so no public page claims a dietitian wrote the
          menus or the nutrition guidance. The home page describes the menus plainly instead
          (&ldquo;Age-banded weekly menus with grocery lists and simple recipes&rdquo;). Supply the real
          name and credentials and the wording can credit them; the printables filed under the
          &ldquo;Dietitian Advice&rdquo; category carry the same open item.
        </p>
      </div>
      <div className="mb-8 rounded-xl border border-accent/40 bg-accent/10 p-4 text-sm text-foreground">
        <p className="font-bold">TO CONFIRM: social profile URLs</p>
        <p className="mt-1 text-muted-foreground">
          No Facebook, Instagram, LinkedIn or YouTube address is stored, so the footer shows no social
          links and the Contact page shows no icons. Paste a real profile URL into Contact &amp; Social
          below to show it; until then the space stays empty rather than showing an icon that goes
          nowhere.
        </p>
      </div>
      {isAdmin && (
        <div className="mb-8 rounded-2xl border border-primary/30 bg-primary/5 p-4 md:p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="font-bold text-foreground">Store build</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Off by default. When on, the app behaves as a wrapped store build: no prices and no
                outward payment links, a membership note and a sign-in prompt in their place, every
                link that leaves the app and the payment route behind the grown-up gate, and no
                analytics loaded or sent. Turn it back off for the ordinary website. Save Changes
                applies it.
              </p>
              <p className="mt-2 text-sm font-semibold text-foreground">
                Currently {values.storeBuild === true ? "on — store build" : "off — website as normal"}
              </p>
            </div>
            <Switch
              checked={values.storeBuild === true}
              onCheckedChange={(v) => set("storeBuild", v)}
              aria-label="Store build"
            />
          </div>
        </div>
      )}
      <ClassroomPlanFields />
      <div className="mb-8 rounded-xl border border-accent/40 bg-accent/10 p-4 text-sm text-foreground">
        <p className="font-bold">TO CONFIRM: bookplate artwork</p>
        <p className="mt-1 text-muted-foreground">
          The free &ldquo;This book belongs to…&rdquo; bookplate is drawn from the app name and the
          theme colours only — there is no logo or illustration to use on it. Confirm the artwork
          before it is promoted further; the sheet itself is live in the printables library.
        </p>
      </div>
      <div className="mb-8 rounded-xl border border-accent/40 bg-accent/10 p-4 text-sm text-foreground">
        <p className="font-bold">TO CONFIRM: store screenshots</p>
        <p className="mt-1 text-muted-foreground">
          The app manifest has no screenshots entries yet, so store listings show none. Once real
          screenshots of the app exist, add them to the manifest as one
          <span className="font-semibold"> narrow </span>(phone) and one
          <span className="font-semibold"> wide </span>(tablet or desktop) entry — real captures only,
          no placeholder images.
        </p>
      </div>
      <form onSubmit={save} className="space-y-8">
        {GROUPS.map((g) => (
          <fieldset key={g.title} className="space-y-4">
            <legend className="text-sm font-bold uppercase tracking-wide text-primary px-1">{g.title}</legend>
            <div className="space-y-4">
              {g.fields.map((f) => (
                <AdminField key={f.name} field={f} value={values[f.name]} onChange={(v) => set(f.name, v)} />
              ))}
            </div>
          </fieldset>
        ))}
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 disabled:opacity-60"
        >
          {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save Changes
        </button>
      </form>
    </div>
  );
}