import React from "react";
import { format } from "date-fns";
import { ExternalLink } from "lucide-react";
import EntityManager from "@/components/admin/EntityManager";

// The sheets the Drive backup covers: activity sheets and activity packs, or a
// sheet whose skill is "activity sheet". This is the same rule the backup
// workflow uses, so the admin list and the backup never disagree.
const getsDriveBackup = (row) =>
  ["Activity Sheets", "Activity Packs"].includes(row.category) || row.skill === "activity sheet";

const isBackedUp = (row) => !!String(row.drive_backup_url || "").trim();

// The day a sheet's Drive copy was made, in plain words. A stored value that
// cannot be read as a date still counts as backed up, so the state is never
// hidden by a bad timestamp.
const backedUpOn = (value) => {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : format(date, "d MMM yyyy");
};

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
  {
    key: "drive_backed_up_at",
    label: "Drive backup",
    render: (v, row) => {
      if (isBackedUp(row)) {
        const on = backedUpOn(v);
        return (
          <a
            href={row.drive_backup_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-primary font-medium hover:underline"
            title="Open the backed-up copy in Google Drive"
          >
            {on ? `Backed up ${on}` : "Backed up"}
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        );
      }
      if (!getsDriveBackup(row)) {
        return (
          <span
            className="text-muted-foreground/50"
            title="Drive backup applies to activity sheets and activity packs."
          >
            —
          </span>
        );
      }
      return <span className="font-medium text-amber-700">Not backed up</span>;
    },
  },
  { key: "download_count", label: "Downloads" },
  { key: "isPublished", label: "Published", type: "toggle" },
  { key: "sortOrder", label: "Order" },
  { key: "_actions", label: "", type: "actions" },
];

// The sheets the backup still owes a copy, so the list can be worked through
// without opening each record.
const filters = [
  { key: "missing", label: "Missing a backup", match: (row) => getsDriveBackup(row) && !isBackedUp(row) },
  { key: "backed_up", label: "Backed up", match: isBackedUp },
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
        filters={filters}
        fields={fields}
        sortBy="sortOrder"
        defaultValues={{ isPublished: true, sortOrder: 0, category: "Worksheets", language: "English" }}
      />
    </div>
  );
}