import React, { useState } from "react";
import EntityManager from "@/components/admin/EntityManager";
import BookCsvImport from "@/components/admin/BookCsvImport";

const columns = [
  { key: "coverImageUrl", label: "Cover", type: "image" },
  { key: "title", label: "Title" },
  { key: "themes", label: "Themes" },
  { key: "ageRange", label: "Age" },
  { key: "price", label: "Price" },
  { key: "featured", label: "Featured", type: "toggle" },
  { key: "isPublished", label: "Published", type: "toggle" },
  { key: "sortOrder", label: "Order" },
  { key: "_actions", label: "", type: "actions" },
];

const fields = [
  { name: "title", label: "Title", type: "text", required: true },
  { name: "author", label: "Author", type: "text" },
  { name: "category", label: "Category", type: "select", options: ["Picture Book", "Chapter Book", "Guide", "Anthology"] },
  { name: "themes", label: "Themes", type: "text" },
  { name: "ageRange", label: "Age Range", type: "text" },
  { name: "price", label: "Price", type: "number" },
  { name: "isFree", label: "Free", type: "boolean" },
  { name: "coverImageUrl", label: "Cover Image", type: "image" },
  { name: "buyUrl", label: "Buy URL", type: "text", helper: "Paste the Amazon or KDP listing URL here" },
  { name: "storyText", label: "Story Text", type: "rich", helper: "Descriptive story shown on the book's detail page" },
  { name: "specs", label: "Full Specs", type: "rich", helper: "e.g. Pages, Language, Dimensions, ISBN" },
  { name: "galleryImages", label: "Gallery Images", type: "gallery", helper: "Extra images shown in the book's gallery" },
  { name: "featured", label: "Featured", type: "boolean" },
  { name: "sortOrder", label: "Sort Order", type: "number" },
  { name: "isPublished", label: "Published", type: "boolean" },
];

export default function AdminBooks() {
  const [imported, setImported] = useState(0);
  return (
    <div className="p-8 space-y-8">
      <BookCsvImport onImported={() => setImported((n) => n + 1)} />
      <EntityManager
        key={imported}
        entityName="Book"
        title="Books"
        columns={columns}
        fields={fields}
        sortBy="sortOrder"
        defaultValues={{
          author: "Namu Marupudi",
          category: "Picture Book",
          isPublished: true,
          isFree: false,
          featured: false,
          sortOrder: 0,
          price: 0,
        }}
      />
    </div>
  );
}