import React from "react";
import EntityManager from "@/components/admin/EntityManager";

const columns = [
  { key: "imageUrl", label: "Image", type: "image" },
  { key: "title", label: "Title" },
  { key: "price_usd", label: "Price (USD)" },
  { key: "price_inr", label: "Price (INR)" },
  {
    key: "downloadUrl",
    label: "File",
    render: (v, row) =>
      v || row.file_uri ? (
        <span className="text-primary font-medium">Ready ✓</span>
      ) : (
        <span className="text-muted-foreground/40">—</span>
      ),
  },
  { key: "isPublished", label: "Published", type: "toggle" },
  { key: "sortOrder", label: "Order" },
  { key: "_actions", label: "", type: "actions" },
];

const fields = [
  { name: "title", label: "Title", type: "text", required: true },
  { name: "description", label: "Description", type: "textarea" },
  { name: "isFree", label: "Free", type: "boolean" },
  { name: "price_usd", label: "Price (USD)", type: "number" },
  { name: "price_inr", label: "Price (INR)", type: "number", helper: "Leave empty to show the USD price" },
  { name: "imageUrl", label: "Cover Image", type: "image" },
  { name: "downloadUrl", label: "Free download file", type: "file", helper: "For FREE items: upload the PDF; the field stores its public URL." },
  {
    name: "file_uri",
    label: "Paid download file",
    type: "privateFile",
    helper: "For PAID items: upload the file buyers get after paying. It is stored privately (no public link) and served to that buyer only.",
  },
  { name: "sortOrder", label: "Sort Order", type: "number" },
  { name: "isPublished", label: "Published", type: "boolean" },
];

export default function AdminDigitalProducts() {
  return (
    <div className="p-8">
      <EntityManager
        entityName="DigitalProduct"
        title="Digital Products"
        columns={columns}
        fields={fields}
        sortBy="sortOrder"
        defaultValues={{ isFree: true, isPublished: true, sortOrder: 0 }}
      />
    </div>
  );
}