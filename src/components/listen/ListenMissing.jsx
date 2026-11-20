import React, { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, BookOpen } from "lucide-react";

// A listening address that names no book. Never a bare 404: it says so kindly
// and takes the visitor to the library.
export default function ListenMissing() {
  const navigate = useNavigate();

  useEffect(() => {
    const timer = setTimeout(() => navigate("/books", { replace: true }), 6000);
    return () => clearTimeout(timer);
  }, [navigate]);

  return (
    <div className="min-h-screen w-full bg-background text-foreground flex items-center justify-center px-5 py-16">
      <div className="w-full max-w-md text-center">
        <BookOpen className="mx-auto w-10 h-10 text-primary/40" strokeWidth={1.5} />
        <h1 className="mt-4 text-2xl font-extrabold">We couldn&apos;t find that book</h1>
        <p className="mt-2 text-muted-foreground">
          This listening link doesn&apos;t match a book in our library. Taking you to the
          library, where every read-along lives.
        </p>
        <Link
          to="/books"
          className="mt-6 inline-flex min-h-[52px] items-center gap-2 rounded-xl bg-primary px-5 font-bold text-primary-foreground"
        >
          <ArrowLeft className="w-4 h-4" /> Browse the library
        </Link>
      </div>
    </div>
  );
}