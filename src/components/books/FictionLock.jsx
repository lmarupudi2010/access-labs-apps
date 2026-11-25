import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Lock, ShieldCheck } from "lucide-react";
import GrownUpGate from "@/components/gate/GrownUpGate";
import { MIN_FICTION_AGE, saveFictionUnlock } from "@/lib/restrictedBooks";

// Shown in place of a fiction novel until a grown-up has passed the age check.
// The book's own panels, description and reader are never rendered behind it, so
// nothing can be read by scrolling or by a screen reader before it is unlocked.
export default function FictionLock({ book, onUnlock }) {
  const [asking, setAsking] = useState(false);

  const pass = () => {
    saveFictionUnlock();
    setAsking(false);
    onUnlock();
  };

  return (
    <div className="container-pad mx-auto max-w-xl py-16 text-center">
      <div className="rounded-3xl border border-border bg-card p-8 soft-shadow">
        <span className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary/10 text-primary">
          <Lock className="w-8 h-8" strokeWidth={1.5} />
        </span>
        <h1 className="mt-5 font-heading text-2xl font-extrabold text-foreground">
          This novel is for older readers
        </h1>
        <p className="mt-3 text-muted-foreground">
          {book?.title ? (
            <>
              <span className="font-semibold text-foreground">{book.title}</span> is a fiction
              novel for readers aged {MIN_FICTION_AGE} and over.
            </>
          ) : (
            <>Fiction novels here are for readers aged {MIN_FICTION_AGE} and over.</>
          )}
        </p>
        <p className="mt-2 text-muted-foreground">Ask a grown-up to unlock it on this device.</p>
        <button
          type="button"
          onClick={() => setAsking(true)}
          className="mt-6 inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-primary-foreground font-bold hover:bg-primary/90 transition-colors"
        >
          <ShieldCheck className="w-5 h-5" /> Ask a grown-up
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