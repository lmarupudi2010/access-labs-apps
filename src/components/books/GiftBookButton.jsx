import React, { useState } from "react";
import { Gift } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import GiftBookForm from "@/components/books/GiftBookForm";
import { isPrintableType } from "@/lib/bookType";

// "Gift this book" on every book page. The panel holds the form; the buyer then
// pays for the book on the store's own checkout, and the gift email goes out once
// the payment is confirmed. Only a book that can actually be read and bought is
// offered — a free title or a printable has nothing to give.
export default function GiftBookButton({ book, className = "" }) {
  const [open, setOpen] = useState(false);

  const sellable =
    !!book &&
    book.isPublished !== false &&
    !book.isFree &&
    book.readAlongEnabled !== false &&
    !isPrintableType(book);
  if (!sellable) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-semibold text-foreground hover:border-primary/40 ${className}`}
      >
        <Gift className="h-4 w-4 text-primary" /> Gift this book
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Gift this book</DialogTitle>
            <DialogDescription>
              Send {book?.title} to someone with a note from you. You pay for the book now; the gift
              email goes out on the day you choose.
            </DialogDescription>
          </DialogHeader>

          <GiftBookForm book={book} onStarted={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
    </>
  );
}