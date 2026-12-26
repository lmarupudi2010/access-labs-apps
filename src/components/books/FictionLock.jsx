import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Lock, ShieldCheck } from "lucide-react";
import GrownUpGate from "@/components/gate/GrownUpGate";
import { MIN_FICTION_AGE, saveFictionUnlock } from "@/lib/restrictedBooks";
import { recordAgeRange } from "@/lib/ageBands";
import { ADULT_HEALTH_MIN_AGE, isTeluguAdultHealthBook, TELUGU_HEALTH_TITLE } from "@/lib/adultHealthGuide";

// Shown in place of a fiction novel, or of the fiction section itself, until a
// grown-up has confirmed their age. The books behind it are never rendered, so
// nothing can be read by scrolling or by a screen reader before it is unlocked.
export default function FictionLock({ book, section, onUnlock }) {
  const [asking, setAsking] = useState(false);

  const pass = () => {
    saveFictionUnlock();
    setAsking(false);
    onUnlock();
  };

  const adultGuide = !section && isTeluguAdultHealthBook(book);
  const heading = section
    ? "This section is for older readers"
    : adultGuide
      ? "This book is for adults"
      : "This novel is for older readers";

  // The book's own recorded age, so a 16+ novel is never described as a 13+ one.
  const minAge = adultGuide
    ? ADULT_HEALTH_MIN_AGE
    : Math.max(MIN_FICTION_AGE, recordAgeRange(book || {})?.[0] || 0);

  const body = section ? (
    <>This shelf holds titles for readers aged {minAge} and over, including adult books.</>
  ) : adultGuide ? (
    <>
      <span className="font-semibold text-foreground">{TELUGU_HEALTH_TITLE}</span> is an adult
      health book. It stays on the adult shelf.
    </>
  ) : book?.title ? (
    <>
      <span className="font-semibold text-foreground">{book.title}</span> is a fiction novel for
      readers aged {minAge} and over.
    </>
  ) : (
    <>Fiction novels here are for readers aged {minAge} and over.</>
  );

  return (
    <div className="container-pad mx-auto max-w-xl py-16 text-center">
      <div className="rounded-3xl border border-border bg-card p-8 soft-shadow">
        <span className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary/10 text-primary">
          <Lock className="w-8 h-8" strokeWidth={1.5} />
        </span>
        <h1 className="mt-5 font-heading text-2xl font-extrabold text-foreground">{heading}</h1>
        <p className="mt-3 text-muted-foreground">{body}</p>
        <p className="mt-2 text-muted-foreground">
          Ask a grown-up to confirm they are {minAge} or older on this device.
        </p>
        <button
          type="button"
          onClick={() => setAsking(true)}
          className="mt-6 inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-primary-foreground font-bold hover:bg-primary/90 transition-colors"
        >
          <ShieldCheck className="w-5 h-5" /> Confirm I am {minAge} or older
        </button>
        <p className="mt-6 text-sm">
          <Link to="/books" className="font-semibold text-primary hover:underline">
            Back to the library
          </Link>
        </p>
      </div>

      <GrownUpGate open={asking} onPass={pass} onCancel={() => setAsking(false)} />
    </div>
  );
}