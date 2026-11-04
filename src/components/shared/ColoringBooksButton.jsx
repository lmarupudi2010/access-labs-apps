import React from "react";
import { Link } from "react-router-dom";
import { Palette } from "lucide-react";
import { categoryLabel } from "@/lib/categoryLabels";

// The coloring books live in the free printables catalogue under the Colouring
// skill, so this one link reaches them from wherever the books and guides are.
export const COLORING_BOOKS_PATH = "/Catalog/Printables?skill=Colouring";

export default function ColoringBooksButton({ className = "" }) {
  return (
    <Link
      to={COLORING_BOOKS_PATH}
      className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-primary/30 bg-card text-primary text-sm font-semibold hover:bg-primary/10 transition-colors ${className}`}
    >
      <Palette className="w-4 h-4" strokeWidth={1.9} /> {categoryLabel("Coloring Books")}
    </Link>
  );
}