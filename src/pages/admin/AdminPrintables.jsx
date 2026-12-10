import React from "react";
import EntityManager from "@/components/admin/EntityManager";
import PrintableDriveBackup from "@/components/admin/printables/PrintableDriveBackup";

const columns = [
  { key: "imageUrl", label: "Image", type: "image" },
  { key: "title", label: "Title" },
  { key: "category", label: "Category" },
  { key: "themes", label: "Themes" },
  { key: "language", label: "Language" },
  { key: "ageRange", label: "Ages" },
  {
    key: "downloadUrl",
    label: "File",
    render: (v) =>
      v ? (
        <span className="text-primary font-medium">PDF ✓</span>
      ) : (
        <span className="text-muted-foreground/40">—</span>
      ),
  },
  { key: "download_count", label: "Downloads" },
  {
    key: "drive_backed_up_at",
    label: "Drive backup",
    render: (_v, row) => <PrintableDriveBackup printable={row} />,
  },
  { key: "isPublished", label: "Published", type: "toggle" },
  { key: "sortOrder", label: "Order" },
  { key: "_actions", label: "", type: "actions" },
];

const fields = [
  { name: "title", label: "Title", type: "text", required: true },
  { name: "description", label: "Description", type: "textarea" },
  { name: "themes", label: "Themes", type: "text", helper: "Comma-separated, e.g. Safety, Education" },
  {
    name: "category",
    label: "Category",
    type: "select",
    options: ["Worksheets", "Activity Sheets", "Coloring Pages", "Planners", "Checklists", "Games", "Other"],
  },
  { name: "ageRange", label: "Age Range", type: "text", helper: "e.g. 4-8" },
  {
    name: "language",
    label: "Language",
    type: "select",
    options: ["English", "Hindi", "Telugu", "Tamil", "Spanish"],
    helper: "Drives the Language filter in the printables catalogue.",
  },
  { name: "imageUrl", label: "Cover Image", type: "image" },
  { name: "downloadUrl", label: "Downloadable PDF", type: "file", helper: "Upload the PDF; the field stores its public URL." },
  { name: "galleryImages", label: "Preview Gallery", type: "gallery", helper: "Add multiple preview images so parents can see what they are downloading" },
  { name: "sortOrder", label: "Sort Order", type: "number" },
  { name: "isPublished", label: "Published", type: "boolean" },
];

export default function AdminPrintables() {
  return (
    <div className="p-8">
      <EntityManager
        entityName="Printable"
        title="Printables"
        columns={columns}
        fields={fields}
        sortBy="sortOrder"
        defaultValues={{ isPublished: true, sortOrder: 0, category: "Worksheets", language: "English" }}
      />
    </div>
  );
}