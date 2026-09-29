import React from "react";
import EntityManager from "@/components/admin/EntityManager";

const slugify = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const columns = [
  { key: "title", label: "Title" },
  { key: "theme", label: "Theme" },
  { key: "slug", label: "Slug" },
  { key: "status", label: "Status" },
  { key: "_actions", label: "", type: "actions" },
];

const fields = [
  { name: "title", label: "Title", type: "text", required: true },
  { name: "slug", label: "Slug", type: "text", deriveFrom: "title", derive: slugify, helper: "Used for /guides/[slug]" },
  { name: "theme", label: "Theme", type: "text", helper: "Short topic label, e.g. Online safety" },
  { name: "summary", label: "Summary", type: "textarea", helper: "One or two sentences shown on the guide card" },
  { name: "body", label: "Article", type: "rich" },
  { name: "related_books", label: "Related books", type: "list", helper: "One Book record id per line" },
  { name: "related_printables", label: "Related printables", type: "list", helper: "One Printable record id per line" },
  { name: "status", label: "Status", type: "select", options: ["published", "draft"] },
];

export default function AdminGuides() {
  return (
    <div className="p-8">
      <EntityManager
        entityName="Guide"
        title="Guides"
        columns={columns}
        fields={fields}
        sortBy="-updated_date"
        defaultValues={{ status: "published", related_books: [], related_printables: [] }}
      />
    </div>
  );
}