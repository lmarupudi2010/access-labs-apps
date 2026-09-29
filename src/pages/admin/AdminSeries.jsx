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
  { key: "cover_image", label: "Cover", type: "image" },
  { key: "name", label: "Series" },
  { key: "slug", label: "Slug" },
  { key: "order", label: "Order" },
  { key: "books", label: "Books", render: (v) => (Array.isArray(v) ? v.length : 0) },
  { key: "_actions", label: "", type: "actions" },
];

const fields = [
  { name: "name", label: "Series name", type: "text", required: true },
  { name: "slug", label: "Slug", type: "text", deriveFrom: "name", derive: slugify, helper: "Used for /series/[slug]" },
  { name: "description", label: "Description", type: "textarea" },
  { name: "cover_image", label: "Cover image", type: "image" },
  { name: "order", label: "Display order", type: "number" },
  {
    name: "books",
    label: "Books in this series",
    type: "list",
    helper: "One Book record id per line, in reading order. Books also carry their own series + series number.",
  },
];

export default function AdminSeries() {
  return (
    <div className="p-8">
      <EntityManager
        entityName="Series"
        title="Series"
        columns={columns}
        fields={fields}
        sortBy="order"
        defaultValues={{ order: 0, books: [] }}
      />
    </div>
  );
}