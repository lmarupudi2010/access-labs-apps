import React from "react";
import EntityManager from "@/components/admin/EntityManager";

const today = new Date().toISOString().slice(0, 10);

const columns = [
  { key: "coverImageUrl", label: "Cover", type: "image" },
  { key: "title", label: "Title" },
  { key: "category", label: "Category" },
  { key: "publishedDate", label: "Published" },
  { key: "isPublished", label: "Published", type: "toggle" },
  { key: "_actions", label: "", type: "actions" },
];

const fields = [
  { name: "title", label: "Title", type: "text", required: true },
  {
    name: "category",
    label: "Category",
    type: "select",
    options: ["Health", "Safety", "Nutrition", "Parenting", "Learning"],
  },
  { name: "slug", label: "Slug", type: "text", deriveFrom: "title", derive: slugify, helper: "Auto-generated from title; editable" },
  { name: "excerpt", label: "Excerpt", type: "textarea" },
  { name: "body", label: "Body", type: "rich" },
  { name: "coverImageUrl", label: "Cover Image", type: "image" },
  { name: "publishedDate", label: "Published Date", type: "date" },
  { name: "isPublished", label: "Published", type: "boolean" },
];

function slugify(v) {
  return String(v || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export default function AdminBlogPosts() {
  return (
    <div className="p-8">
      <EntityManager
        entityName="BlogPost"
        title="Blog Posts"
        columns={columns}
        fields={fields}
        sortBy="-publishedDate"
        defaultValues={{ category: "Health", isPublished: false, publishedDate: today }}
      />
    </div>
  );
}