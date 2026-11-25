import React from "react";
import EntityManager from "@/components/admin/EntityManager";
import { useAuth } from "@/lib/AuthContext";

// Fields only an admin may see. "runtimeNote" is an internal note that the App
// entity also hides from non-admins at the database level, so the form must not
// offer it to anyone else either.
const ADMIN_ONLY_FIELDS = new Set(["runtimeNote"]);

const columns = [
  { key: "imageUrl", label: "Image", type: "image" },
  { key: "name", label: "Name" },
  { key: "tagline", label: "Tagline" },
  { key: "themes", label: "Themes" },
  { key: "price", label: "Price" },
  { key: "price_usd", label: "Price (USD)" },
  { key: "status", label: "Status" },
  { key: "featured", label: "Featured", type: "toggle" },
  { key: "isPublished", label: "Published", type: "toggle" },
  { key: "sortOrder", label: "Order" },
  { key: "_actions", label: "", type: "actions" },
];

const fields = [
  { name: "name", label: "Name", type: "text", required: true },
  { name: "tagline", label: "Tagline", type: "text" },
  { name: "description", label: "Description", type: "textarea" },
  { name: "themes", label: "Themes", type: "text", helper: "Comma-separated, e.g. Safety, Education" },
  { name: "price", label: "Price (₹)", type: "number", helper: "Shown to visitors in India, in whole rupees" },
  { name: "price_usd", label: "Price (USD)", type: "number", helper: "Shown to visitors outside India" },
  { name: "billingPeriod", label: "Billing Period", type: "select", options: ["month", "year", "one-time"] },
  {
    name: "status",
    label: "Status",
    type: "select",
    options: ["coming_soon", "open"],
    helper: "coming_soon shows 'Coming soon · <price> when it opens' and a 'Join the waitlist' button. open shows the price, and a 'Get Started' button once CTA URL holds a real sign-up link.",
  },
  { name: "audience", label: "Who it is for", type: "text", helper: "One line, shown on the app page. Leave empty to hide the line." },
  { name: "minAge", label: "Youngest age", type: "number", helper: "TO CONFIRM — shown as 'Ages N and up'. Nothing shows while this is empty." },
  { name: "dataKept", label: "Data — what it keeps", type: "text", helper: "One short line for the app page's 'Your family's data' block." },
  { name: "dataVisible", label: "Data — who can see it", type: "text", helper: "One short line. TO CONFIRM until the app's own policy is checked." },
  { name: "dataDelete", label: "Data — how to delete it", type: "text", helper: "One short line. TO CONFIRM until the app's own deletion route is checked." },
  { name: "cancelHow", label: "How to cancel", type: "text", helper: "TO CONFIRM — shown beside 'Cancel any time' once Status is open." },
  { name: "last_updated", label: "Last updated", type: "text", helper: "Date this app's details were last reviewed, as YYYY-MM-DD." },
  { name: "runtimeNote", label: "Where it runs", type: "text", helper: "TO CONFIRM (web, iPhone, Android). Admin-only note: never shown on the site." },
  { name: "wellnessDisclaimer", label: "Wellness disclaimer", type: "boolean", helper: "Shows 'General wellness information for families, not medical advice…' on the app page." },
  { name: "imageUrl", label: "App Image", type: "image" },
  { name: "ctaUrl", label: "CTA URL", type: "text", helper: "Link the Learn More button opens (leave empty to hide)" },
  { name: "storyText", label: "Story Text", type: "rich", helper: "Descriptive story shown on the app's detail page" },
  { name: "specs", label: "Full Specs", type: "rich", helper: "e.g. Platform, Size, Version, Requirements" },
  { name: "galleryImages", label: "Gallery Images", type: "gallery", helper: "Extra screenshots shown in the app's gallery" },
  { name: "featured", label: "Featured", type: "boolean" },
  { name: "sortOrder", label: "Sort Order", type: "number" },
  { name: "isPublished", label: "Published", type: "boolean" },
];

export default function AdminApps() {
  const { user } = useAuth();
  const visibleFields =
    user?.role === "admin" ? fields : fields.filter((field) => !ADMIN_ONLY_FIELDS.has(field.name));

  return (
    <div className="p-8">
      <EntityManager
        entityName="App"
        title="Apps"
        columns={columns}
        fields={visibleFields}
        sortBy="sortOrder"
        defaultValues={{ billingPeriod: "month", isPublished: true, featured: false, sortOrder: 0, price: 0 }}
      />
    </div>
  );
}