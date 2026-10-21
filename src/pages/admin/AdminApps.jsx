import React from "react";
import EntityManager from "@/components/admin/EntityManager";

const columns = [
  { key: "imageUrl", label: "Image", type: "image" },
  { key: "name", label: "Name" },
  { key: "tagline", label: "Tagline" },
  { key: "themes", label: "Themes" },
  { key: "price", label: "Price" },
  { key: "price_usd", label: "Price (USD)" },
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
  return (
    <div className="p-8">
      <EntityManager
        entityName="App"
        title="Apps"
        columns={columns}
        fields={fields}
        sortBy="sortOrder"
        defaultValues={{ billingPeriod: "month", isPublished: true, featured: false, sortOrder: 0, price: 0 }}
      />
    </div>
  );
}