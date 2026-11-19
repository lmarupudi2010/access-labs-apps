import React from "react";
import { List, X } from "lucide-react";

// Contents for a long book: the chapter openings, in order, with the page each
// one starts on. It is the only practical way through 320 pages — the list
// scrolls, marks where the reader is, and jumps straight to a chapter.
export default function ReaderContentsDrawer({ chapters, pageIndex, onJump, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label="Contents">
      <button
        type="button"
        aria-label="Close contents"
        onClick={onClose}
        className="flex-1 bg-[#1C2B2B]/40"
      />
      <div className="w-[min(22rem,88vw)] h-full bg-[#FFFBF3] border-l border-[#1C2B2B]/10 shadow-2xl flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#1C2B2B]/10">
          <h2 className="flex items-center gap-2 reader-display text-lg font-medium text-[#1C2B2B]">
            <List className="w-4 h-4" strokeWidth={1.6} /> Contents
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close contents"
            className="reader-ghost inline-flex items-center justify-center w-10 h-10 rounded-full"
          >
            <X className="w-4 h-4" strokeWidth={1.6} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto custom-scrollbar px-2 py-3">
          {chapters.length === 0 ? (
            <p className="px-3 py-4 text-sm text-[#5C6B6A]">
              This book has no chapter headings to list.
            </p>
          ) : (
            <ul>
              {chapters.map((chapter) => {
                const current = chapter.index === pageIndex;
                return (
                  <li key={chapter.index}>
                    <button
                      type="button"
                      onClick={() => onJump(chapter.index)}
                      aria-current={current ? "true" : undefined}
                      className={`w-full flex items-start justify-between gap-3 min-h-[44px] rounded-xl px-3 py-2.5 text-left text-sm transition-colors ${
                        current
                          ? "bg-[#A8842F]/12 text-[#1C2B2B] font-semibold"
                          : "text-[#1C2B2B]/85 hover:bg-[#1C2B2B]/5"
                      }`}
                    >
                      <span className="leading-snug">{chapter.label}</span>
                      <span className="reader-meta shrink-0 pt-0.5 text-[#5C6B6A] normal-case">
                        {chapter.pageNumber}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </nav>
      </div>
    </div>
  );
}