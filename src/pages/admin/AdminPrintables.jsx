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
  { key: "imageUrl", label: "Image", type: "image" },
  { key: "title", label: "Title" },
  { key: "category", label: "Category" },
  { key: "skill", label: "Skill" },
  { key: "ageRange", label: "Ages" },
  { key: "download_count", label: "Downloads" },
  { key: "is_weekly_free", label: "Weekly free", type: "toggle" },
  { key: "isPublished", label: "Published", type: "toggle" },
  { key: "_actions", label: "", type: "actions" },
];

const fields = [
  { name: "title", label: "Title", type: "text", required: true },
  { name: "slug", label: "Slug", type: "text", deriveFrom: "title", derive: slugify, helper: "Used for /printables/[slug]" },
  { name: "description", label: "Description", type: "textarea" },
  { name: "themes", label: "Themes", type: "text", helper: "Comma-separated, e.g. Safety, Education" },
  {
    name: "category",
    label: "Category",
    type: "select",
    options: ["Worksheets", "Activity Sheets", "Coloring Pages", "Planners", "Checklists", "Games", "Other"],
  },
  {
    name: "skill",
    label: "Skill",
    type: "select",
    options: ["colouring", "vocabulary", "writing", "maths", "feelings", "safety", "activity sheet"],
    helper: "Used by the printables catalogue filter",
  },
  { name: "ageRange", label: "Age range", type: "text", helper: "e.g. 4-8" },
  { name: "age_min", label: "Youngest age", type: "number" },
  { name: "age_max", label: "Oldest age", type: "number" },
  { name: "imageUrl", label: "Cover image", type: "image" },
  { name: "preview_image", label: "Preview image", type: "image" },
  {
    name: "downloadUrl",
    label: "Downloadable PDF",
    type: "file",
    helper:
      "Optional. Leave empty to have the PDF generated from the title, description and layout below — required for the email-gated weekly printable to stay gated.",
  },
  {
    name: "pdf_layout",
    label: "Generated PDF layout",
    type: "select",
    options: ["lines", "boxes", "contacts", "cards"],
    helper: "Used when no PDF has been uploaded",
  },
  {
    name: "pdf_prompts",
    label: "Box prompts",
    type: "list",
    helper: "One prompt per line for the 'boxes' layout (up to five)",
  },
  {
    name: "is_weekly_free",
    label: "This week's free printable",
    type: "boolean",
    helper: "Only one at a time. This is the download gated behind the email signup.",
  },
  { name: "download_count", label: "Downloads", type: "number", helper: "Counted automatically on the site" },
  { name: "related_book", label: "Related book id", type: "text" },
  { name: "galleryImages", label: "Preview gallery", type: "gallery", helper: "Extra preview images for the printable page" },
  { name: "sortOrder", label: "Sort order", type: "number" },
  { name: "isPublished", label: "Published", type: "boolean" },
];

export default function AdminPrintables() {
  return (
    <div className="p-8">
      <EntityManager
        entityName="Printable"
        title="Free Printables"
        columns={columns}
        fields={fields}
        sortBy="sortOrder"
        defaultValues={{
          isPublished: true,
          sortOrder: 0,
          category: "Worksheets",
          skill: "activity sheet",
          pdf_layout: "lines",
          is_weekly_free: false,
        }}
      />
    </div>
  );
}