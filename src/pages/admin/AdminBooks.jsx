import React from "react";
import EntityManager from "@/components/admin/EntityManager";
import BookPrintableFiles from "@/components/admin/BookPrintableFiles";
import { base44 } from "@/api/base44Client";
import { newBookPriceFields } from "@/lib/newBookPrice";
import { READING_LEVEL_LABELS } from "@/lib/bookLevelFacts";

const columns = [
  { key: "coverImageUrl", label: "Cover", type: "image" },
  { key: "title", label: "Title" },
  { key: "catalogNumber", label: "Catalog No." },
  // The credit the website shows, beside the cover image: if a cover still
  // prints another name, it is visible right here while replacing it.
  { key: "author", label: "Author" },
  { key: "themes", label: "Themes" },
  { key: "ageRange", label: "Age" },
  { key: "readingLevel", label: "Reading level" },
  { key: "reading_level", label: "Level (1–12)" },
  { key: "price", label: "Price" },
  { key: "featured", label: "Featured", type: "toggle" },
  { key: "is_pick_of_month", label: "Pick of month", type: "toggle" },
  { key: "hasSpanishEdition", label: "Español", type: "toggle" },
  { key: "spanishReviewedByHuman", label: "Spanish reviewed", type: "toggle" },
  { key: "isPublished", label: "Published", type: "toggle" },
  { key: "sortOrder", label: "Order" },
  { key: "_actions", label: "", type: "actions" },
];

const fields = [
  { name: "title", label: "Title", type: "text", required: true },
  { name: "author", label: "Author", type: "text" },
  { name: "category", label: "Category", type: "select", options: ["Picture Book", "Chapter Book", "Guide", "Anthology"] },
  { name: "themes", label: "Themes", type: "text" },
  {
    name: "ageRange",
    label: "Age Range",
    type: "text",
    placeholder: "3-7",
    helper: "Shown on the book page and used by the age filters in the library and search, e.g. 3-7.",
  },
  {
    name: "readingLevel",
    label: "Reading level",
    type: "text",
    suggestions: READING_LEVEL_LABELS,
    helper: "The book's own label, shown on the book page and offered as a search filter. Pick a standard label or type another.",
  },
  {
    name: "reading_level",
    label: "Reading level on the 1–12 scale",
    type: "number",
    helper: "1-2 First Words, 3-4 Early Reader, 5-6 Developing, 7-8 Confident, 9-10 Independent, 11-12 Advanced. Drives the level badge and level filters.",
  },
  {
    name: "level_source",
    label: "Where the 1–12 level came from",
    type: "select",
    options: ["estimated", "reviewed"],
    helper: "Choose reviewed once you have checked the level. The badge shows only when this is set, and says 'estimated' until it is reviewed.",
  },
  { name: "price", label: "Price", type: "number" },
  { name: "isFree", label: "Free", type: "boolean" },
  {
    name: "pageCount",
    label: "Pages",
    type: "number",
    helper:
      "10 or fewer prices a new book at $4.99. More than 10 and under 100 prices it at $6.99. 100 or more does not set a price.",
  },
  { name: "price", label: "Book price (USD)", type: "number", helper: "The one price the whole site shows and the checkout charges. A page count in the $4.99 or $6.99 band replaces this on a new book." },
  { name: "price_digital_inr", label: "Digital edition price (INR)", type: "number", helper: "Shown to visitors in India. Leave empty for the standard ₹149" },
  { name: "price_paper_usd", label: "Paperback price (USD)", type: "number", helper: "Leave empty for the standard $9.99" },
  { name: "price_paper_inr", label: "Paperback price (INR)", type: "number", helper: "Shown to visitors in India. Leave empty for the standard ₹399" },
  { name: "coverImageUrl", label: "Cover Image", type: "image" },
  { name: "amazon_url", label: "Amazon / KDP listing URL (paperback)", type: "text" },
  { name: "hardcover_url", label: "Amazon listing URL (hardcover)", type: "text", helper: "Adds a Hardcover row to the book page's format chooser" },
  { name: "kindle_url", label: "Amazon listing URL (Kindle)", type: "text" },
  { name: "buy_url", label: "Digital buy link (Base44 Payments checkout)", type: "text" },
  { name: "storyText", label: "Story Text", type: "rich", helper: "Descriptive story shown on the book's detail page" },
  { name: "specs", label: "Full Specs", type: "rich", helper: "e.g. Pages, Language, Dimensions, ISBN" },
  { name: "galleryImages", label: "Gallery Images", type: "gallery", helper: "Extra images shown in the book's gallery" },
  { name: "featured", label: "Featured", type: "boolean" },
  {
    name: "is_pick_of_month",
    label: "Pick of the month",
    type: "boolean",
    helper: "Puts this title in the home page's Pick of the month card. Only one book should carry it.",
  },
  { name: "sortOrder", label: "Sort Order", type: "number" },
  { name: "isPublished", label: "Published", type: "boolean" },
  {
    name: "hasSpanishEdition",
    label: "Spanish edition available",
    type: "boolean",
    helper:
      "Shows the English / Español switch on the book page and in the reader. English stays the default.",
  },
  { name: "esTitle", label: "Spanish title", type: "text" },
  { name: "esDescription", label: "Spanish description", type: "text" },
  {
    name: "spanishReviewedByHuman",
    label: "Spanish translation read and reviewed by a person",
    type: "boolean",
    helper:
      "Only tick this after reading the translation. Until then the site shows no review badge, and this admin page shows 'TO CONFIRM: human review pending'.",
  },
];

export default function AdminBooks() {
  return (
    <div className="p-8">
      {/* The two places a book's artwork is replaced, named where an admin
          needs them: the cover here, the inside and sample pages next door. */}
      <p className="mb-4 text-sm text-muted-foreground">
        Replace a book&rsquo;s cover with the Cover Image field below. To replace its inside and
        sample pages, use <strong>Book Pages</strong> in the admin menu.
      </p>
      <EntityManager
        entityName="Book"
        title="Books"
        columns={columns}
        fields={fields}
        sortBy="catalogNumber"
        // A book's published PDFs, each with its own printables-shelf switch.
        editorExtra={(book) => <BookPrintableFiles bookId={book.id} />}
        // A new book takes the next free number in its category, once.
        afterCreate={async (book) => {
          await base44.functions.invoke("catalogNumbers", { action: "assign", entity: "Book", id: book.id });
          const band = newBookPriceFields(book.pageCount, book.isFree);
          if (band) await base44.entities.Book.update(book.id, band);
        }}
        defaultValues={{
          author: "Rao Marupudi",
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