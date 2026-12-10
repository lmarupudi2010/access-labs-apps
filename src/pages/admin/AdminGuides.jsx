import React from "react";
import EntityManager from "@/components/admin/EntityManager";

const columns = [
  { key: "title", label: "Title" },
  { key: "slug", label: "Slug" },
  {
    key: "status",
    label: "Status",
    render: (v) => (
      <span
        className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${
          v === "published" ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
        }`}
      >
        {v === "published" ? "Published" : "Draft"}
      </span>
    ),
  },
  { key: "_actions", label: "", type: "actions" },
];

const fields = [
  { name: "title", label: "Title", type: "text", required: true },
  {
    name: "slug",
    label: "Slug",
    type: "text",
    deriveFrom: "title",
    derive: slugify,
    helper: "Auto-generated from the title; editable. The guide opens at /guides/{slug}.",
  },
  { name: "body", label: "Body", type: "rich" },
  {
    name: "status",
    label: "Published",
    type: "select",
    options: ["draft", "published"],
    helper: "Draft guides stay off the public guides list.",
  },
];

function slugify(v) {
  return String(v || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export default function AdminGuides() {
  return (
    <div className="p-8">
      <EntityManager
        entityName="Guide"
        title="Guides"
        columns={columns}
        fields={fields}
        sortBy="title"
        defaultValues={{ status: "draft" }}
      />
    </div>
  );
}