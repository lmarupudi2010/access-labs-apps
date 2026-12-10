import React from "react";

// The page the child reads out loud, one word at a time. While reading it is
// plain text; afterwards every word is a button, so the tricky ones can be
// tapped and taken off the count of words read correctly.
export default function PassageWords({ tokens, tricky, onToggle, interactive = false }) {
  const base = "rounded-md px-0.5 transition-colors";
  return (
    <p className="text-xl leading-relaxed text-foreground sm:text-2xl sm:leading-loose">
      {(tokens || []).map((token, index) => {
        const marked = Boolean(tricky && tricky.has(index));
        if (!token.word || !interactive) {
          return (
            <span
              key={index}
              className={`${base} ${marked ? "bg-destructive/15 text-destructive line-through" : ""}`}
            >
              {token.text}{" "}
            </span>
          );
        }
        return (
          <button
            key={index}
            type="button"
            aria-pressed={marked}
            onClick={() => onToggle(index)}
            className={`${base} hover:bg-secondary ${
              marked ? "bg-destructive/15 text-destructive line-through" : ""
            }`}
          >
            {token.text}{" "}
          </button>
        );
      })}
    </p>
  );
}