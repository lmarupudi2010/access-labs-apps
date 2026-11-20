import React from "react";

// One block of the book, rendered exactly as the content file describes it:
// a heading at its own level and colour, a paragraph (with an optional bold
// leading label, an optional bullet, an optional colour), the images, or a
// bordered table.
export default function GuideBlock({ block, index, active, innerRef, onStartHere }) {
  if (!block) return null;
  const colour = block.c ? { color: block.c } : undefined;
  const startHere = (event) => {
    event.preventDefault();
    onStartHere(index);
  };
  const shared = { ref: innerRef, "data-active": active ? "1" : "0", onDoubleClick: startHere };

  if (block.t === "h") {
    const level = [1, 2, 3].includes(Number(block.lvl)) ? Number(block.lvl) : 2;
    const Tag = `h${level}`;
    return (
      <Tag {...shared} className={`guide-heading guide-h${level}`} style={colour}>
        {block.x}
      </Tag>
    );
  }

  if (block.t === "p") {
    const text = String(block.x || "");
    const label = typeof block.b === "string" ? block.b : "";
    const hasLabel = Boolean(label) && text.startsWith(label);
    return (
      <div {...shared} className={`guide-block${block.li === 1 ? " guide-bullet" : ""}`}>
        <p className="guide-p" style={colour}>
          {hasLabel && <strong>{label}</strong>}
          {hasLabel ? text.slice(label.length) : text}
        </p>
      </div>
    );
  }

  if (block.t === "img") {
    const sources = Array.isArray(block.src) ? block.src : block.src ? [block.src] : [];
    return (
      <figure {...shared} className="guide-fig">
        {sources.map((source, i) => (
          <img key={i} src={source} alt="Figure from the guide" className="guide-img" loading="lazy" />
        ))}
      </figure>
    );
  }

  if (block.t === "table") {
    const rows = Array.isArray(block.rows) ? block.rows : [];
    return (
      <div {...shared} className="guide-table-wrap">
        <table className="guide-table">
          <tbody>
            {rows.map((row, r) => (
              <tr key={r}>
                {(Array.isArray(row) ? row : [row]).map((cell, c) => (
                  <td key={c}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return null;
}