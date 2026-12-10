import React, { useEffect, useState } from "react";
import { Textarea } from "@/components/ui/textarea";

// A list of short strings (a plan's features) edited as one item per line. The
// stored value is the array; the box shows the lines. The text is only reset
// when the incoming array is not the one these lines already describe, so typing
// never fights the value it just sent.
export default function LinesField({ id, value, onChange, placeholder, rows = 6 }) {
  const joined = Array.isArray(value) ? value.join("\n") : "";
  const [text, setText] = useState(joined);

  useEffect(() => {
    const current = text
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .join("\n");
    if (joined !== current) setText(joined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [joined]);

  const change = (next) => {
    setText(next);
    onChange(
      next
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
    );
  };

  return (
    <Textarea
      id={id}
      value={text}
      onChange={(e) => change(e.target.value)}
      rows={rows}
      placeholder={placeholder || "One per line"}
      className="mt-1.5"
    />
  );
}