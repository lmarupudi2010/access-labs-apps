import React from "react";
import { Link } from "react-router-dom";
import { Languages, List, X } from "lucide-react";
import { hasText } from "@/lib/homeUtils";
import AuthorLink from "@/components/shared/AuthorLink";
import { READER_MODES } from "@/lib/readerMode";

// Minimal transparent reader header that fades out with the chrome. It carries
// the close button, the book title/author, the active reading mode with a way
// to switch it, the English / Espanol switch for a book that has a Spanish
// edition, and the page position.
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

// Which mode is active, and the one tap that changes it. The chosen mode holds
// for the rest of the book, so every page turn stays in it.
function ModeSwitch({ mode, onChange }) {
  if (!mode) return null;
  return (
    <div
      role="group"
      aria-label="Reading mode"
      className="inline-flex items-center rounded-full border border-[#1C2B2B]/15 bg-white/60 p-0.5"
    >
      {READER_MODES.map((option) => {
        const active = mode === option.id;
        return (
          <button
            key={option.id}
            type="button"
            onClick={() => onChange(option.id)}
            aria-pressed={active}
            title={option.label}
            className={`px-2.5 sm:px-3 py-1 rounded-full reader-meta transition-colors ${
              active ? "bg-[#2D6A6A] text-white" : "text-[#5C6B6A] hover:text-[#1C2B2B]"
            }`}
          >
            <span className="sm:hidden">{option.short}</span>
            <span className="hidden sm:inline">{option.label}</span>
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
  mode = null,
  onModeChange,
  // A book whose one printed code opens two editions offers the other edition
  // here: { to, label, onClick }.
  languageSwitch = null,
  // Long books carry a contents drawer; a picture book does not.
  onOpenContents = null,
  bookNoun = "story",
  // The narration strip (page menu, paces, play, text size) sits under the row.
  children = null,
  // A long book puts the header in normal flow at the top of the screen, so it
  // can never sit on top of the page's first lines and never fades away.
  inline = false,
}) {
  return (
    <header
      className={
        inline
          ? "relative z-30 shrink-0 border-b border-[#1C2B2B]/10 bg-[#FBF7EE]/90 backdrop-blur"
          : `reader-chrome fixed top-0 inset-x-0 z-30 ${chromeVisible ? "" : "reader-chrome-hidden"}`
      }
    >
      <div
        className={`mx-auto max-w-5xl flex items-center gap-3 px-4 sm:px-6 ${
          inline ? "py-2.5" : "py-4"
        }`}
      >
        <button
          type="button"
          onClick={onExit}
          aria-label="Exit reader"
          className="reader-ghost inline-flex items-center justify-center w-9 h-9 rounded-full shrink-0"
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
          {hasText(book?.catalogNumber) && (
            <p className="reader-meta text-[10px] text-[#5C6B6A] mt-0.5">{book.catalogNumber}</p>
          )}
        </div>
        {onModeChange && (
          <div className="shrink-0">
            <ModeSwitch mode={mode} onChange={onModeChange} />
          </div>
        )}
        {languageSwitch &&
          (languageSwitch.to ? (
            <Link
              to={languageSwitch.to}
              onClick={languageSwitch.onClick}
              aria-label={languageSwitch.label}
              title={`Switch language — ${languageSwitch.label}`}
              className="reader-ghost inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 shrink-0 reader-meta text-[#2D6A6A] hover:text-[#1C2B2B]"
            >
              <Languages className="w-4 h-4" strokeWidth={1.5} />
              <span className="hidden sm:inline">{languageSwitch.label}</span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={languageSwitch.onClick}
              aria-label={languageSwitch.label}
              title={`Switch language — ${languageSwitch.label}`}
              className="reader-ghost inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 shrink-0 reader-meta text-[#2D6A6A] hover:text-[#1C2B2B]"
            >
              <Languages className="w-4 h-4" strokeWidth={1.5} />
              <span className="hidden sm:inline">{languageSwitch.label}</span>
            </button>
          ))}
        {showSpanish && onLanguageChange && (
          <div className="shrink-0 hidden md:block">
            <LanguageSwitch language={language} onChange={onLanguageChange} />
          </div>
        )}
        {onOpenContents && (
          <button
            type="button"
            onClick={onOpenContents}
            aria-label={`Contents of this ${bookNoun}`}
            title="Contents"
            className="reader-ghost inline-flex items-center justify-center w-9 h-9 rounded-full shrink-0"
          >
            <List className="w-4 h-4" strokeWidth={1.5} />
          </button>
        )}
        <div className="reader-meta normal-case text-[#5C6B6A] w-24 text-right hidden sm:block shrink-0">
          Page {pageIndex + 1} of {totalPages}
        </div>
      </div>
      {children && (
        <div className="mx-auto max-w-5xl px-4 sm:px-6 pb-2">{children}</div>
      )}
    </header>
  );
}