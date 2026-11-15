import React from "react";
import { X } from "lucide-react";
import { hasText } from "@/lib/homeUtils";
import AuthorLink from "@/components/shared/AuthorLink";

// Minimal transparent reader header that fades out with the chrome. The
// progress indicator is the thin gold line pinned to the viewport top in
// PageReader; this bar carries only the close button, the book title/author,
// the English / Espanol switch for a book that has a Spanish edition, and the
// page position in small caps.
function LanguageSwitch({ language, onChange }) {
  const options = [
    { code: "en", label: "English" },
    { code: "es", label: "Español" },
  ];
  return (
    <div
      role="group"
      aria-label="Reading language"
      className="inline-flex items-center rounded-full border border-[#1C2B2B]/15 bg-white/60 p-0.5"
    >
      {options.map((o) => {
        const active = (language || "en") === o.code;
        return (
          <button
            key={o.code}
            type="button"
            onClick={() => onChange(o.code)}
            aria-pressed={active}
            className={`px-3 py-1 rounded-full reader-meta transition-colors ${
              active ? "bg-[#A8842F] text-white" : "text-[#5C6B6A] hover:text-[#1C2B2B]"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export default function ReaderTopBar({
  book,
  pageIndex,
  totalPages,
  progressPct,
  onExit,
  chromeVisible,
  showSpanish = false,
  language = "en",
  onLanguageChange,
}) {
  return (
    <header
      className={`reader-chrome fixed top-0 inset-x-0 z-30 ${chromeVisible ? "" : "reader-chrome-hidden"}`}
    >
      <div className="mx-auto max-w-5xl flex items-center gap-4 px-6 py-4">
        <button
          type="button"
          onClick={onExit}
          aria-label="Exit reader"
          className="reader-ghost inline-flex items-center justify-center w-9 h-9 rounded-full"
        >
          <X className="w-4 h-4" strokeWidth={1.5} />
        </button>
        <div className="min-w-0 flex-1 text-center">
          <h1
            className="reader-display text-[15px] md:text-base font-medium text-[#1C2B2B] truncate"
            style={{ letterSpacing: "0.01em" }}
          >
            {book?.title}
          </h1>
          {hasText(book?.author) && (
            <p className="reader-meta text-[#A8842F] mt-1">
              <AuthorLink name={book.author} className="hover:text-[#1C2B2B]" />
            </p>
          )}
        </div>
        {showSpanish && onLanguageChange && (
          <div className="shrink-0">
            <LanguageSwitch language={language} onChange={onLanguageChange} />
          </div>
        )}
        <div className="reader-meta text-[#5C6B6A] w-28 text-right hidden sm:block">
          Page {pageIndex + 1} of {totalPages}
        </div>
      </div>
    </header>
  );
}