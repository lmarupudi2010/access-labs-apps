import React from "react";
import { BookOpen } from "lucide-react";

// Left page of a PDF-imported book: the live source page rendered by pdf.js.
export default function ReaderPdfPane({ canvasRef, loading, error }) {
  return (
    <div className="w-full h-full flex items-center justify-center">
      {loading ? (
        <div className="w-10 h-10 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
      ) : error ? (
        <BookOpen className="w-16 h-16 text-muted-foreground/30" strokeWidth={1.5} />
      ) : (
        <canvas ref={canvasRef} className="w-full h-auto" />
      )}
    </div>
  );
}