import React from "react";
import EntityManager from "@/components/admin/EntityManager";

const columns = [
  { key: "code", label: "Code" },
  { key: "label", label: "For" },
  { key: "grants", label: "Unlocks" },
  { key: "duration_days", label: "Days" },
  { key: "max_uses", label: "Max uses" },
  { key: "times_used", label: "Used" },
  { key: "expires_at", label: "Last day" },
  { key: "is_active", label: "Active", type: "toggle" },
  { key: "_actions", label: "", type: "actions" },
];

const fields = [
  {
    name: "code",
    label: "Code or password",
    type: "text",
    required: true,
    helper: "What the reader types. Spaces and dashes are ignored, capitals don't matter.",
  },
  { name: "label", label: "For", type: "text", helper: "Who it's for, e.g. 'Reviewer — Book Riot'. Only you see this." },
  {
    name: "grants",
    label: "Unlocks",
    type: "select",
    options: ["all_books", "one_book"],
    helper: "all_books = every published paid book. one_book = only the book id below.",
  },
  { name: "bookId", label: "Book id (one_book only)", type: "text", helper: "Leave empty when the code unlocks all books." },
  { name: "duration_days", label: "Days of access", type: "number", helper: "Counted from when a reader redeems it. Empty = never expires." },
  { name: "max_uses", label: "How many readers can use it", type: "number", helper: "Empty = no limit." },
  { name: "expires_at", label: "Last day it can be redeemed", type: "date" },
  { name: "is_active", label: "Active", type: "boolean" },
  { name: "notes", label: "Notes", type: "textarea" },
];

export default function AdminAccessCodes() {
  return (
    <div className="p-8">
      <p className="mb-4 text-sm text-muted-foreground max-w-2xl">
        Give a reviewer, teacher or family a code that opens books in the read-along reader — for a set
        number of days, a set number of readers, or both. Codes only work for signed-in readers.
      </p>
      <EntityManager
        entityName="AccessCode"
        title="Access Codes"
        columns={columns}
        fields={fields}
        sortBy="-created_date"
        defaultValues={{ grants: "all_books", duration_days: 7, times_used: 0, is_active: true }}
      />
    </div>
  );
}