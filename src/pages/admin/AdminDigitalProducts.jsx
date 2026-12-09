import React from "react";
import EntityManager from "@/components/admin/EntityManager";
import { base44 } from "@/api/base44Client";
import { newProductPriceFields } from "@/lib/newBookPrice";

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
  {
    name: "price_usd",
    label: "Price (USD)",
    type: "number",
    helper:
      "For one new book, the page count sets this: 10 pages or fewer is $4.99, and more than 10 and under 100 pages is $6.99. A book of 100 pages or more keeps the price entered here.",
  },
  {
    name: "page_count",
    label: "Pages",
    type: "number",
    helper:
      "Pages in the file. 10 or fewer prices a new book at $4.99. More than 10 and under 100 prices it at $6.99. 100 or more does not set a price.",
  },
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
        afterCreate={async (product) => {
          await base44.functions.invoke("catalogNumbers", {
            action: "assign",
            entity: "DigitalProduct",
            id: product.id,
          });
          // A new book is priced from its page count. A bundle, a collection,
          // a book of 100 pages or more, and a product with no page count are
          // not given a price by this rule.
          const band = newProductPriceFields(product);
          if (band) {
            await base44.entities.DigitalProduct.update(product.id, band);
            return;
          }
          const shown = Number(product.price_usd);
          const retired = Number(product.price);
          if (Number.isFinite(shown) && shown > 0 && retired !== shown) {
            await base44.entities.DigitalProduct.update(product.id, { price: shown });
          }
        }}
        defaultValues={{ isFree: true, isPublished: true, sortOrder: 0 }}
      />
    </div>
  );
}