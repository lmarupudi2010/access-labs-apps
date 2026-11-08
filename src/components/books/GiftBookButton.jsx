import React, { useState } from "react";
import { Gift, Check } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import GiftBookForm from "@/components/books/GiftBookForm";

// "Gift this book" on every book page. The panel holds the form, then the
// confirmation of the date the gift was scheduled for.
export default function GiftBookButton({ book, className = "" }) {
  const [open, setOpen] = useState(false);
  const [scheduled, setScheduled] = useState(null);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setScheduled(null);
          setOpen(true);
        }}
        className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-semibold text-foreground hover:border-primary/40 ${className}`}
      >
        <Gift className="h-4 w-4 text-primary" /> Gift this book
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Gift this book</DialogTitle>
            <DialogDescription>
              Send {book?.title} to someone with a note from you. Nothing is charged here.
            </DialogDescription>
          </DialogHeader>

          {scheduled ? (
            <div className="rounded-2xl border border-primary/25 bg-primary/5 p-4">
              <p className="flex items-center gap-2 font-bold text-foreground">
                <Check className="h-5 w-5 text-primary" /> Gift scheduled
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {book?.title} is set to go to {scheduled.email} on {scheduled.sendDate}. It sits in the
                gift queue until then, and an admin can see its status.
              </p>
            </div>
          ) : (
            <GiftBookForm book={book} onScheduled={setScheduled} />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}