import React from "react";

// Shared form primitives for the Sick Day Planner. The .sdp-* classes live in
// index.css; these just wire label + control to the page's state.
export function Field({ label, value, onChange, placeholder, type = "text", ...rest }) {
  return (
    <label className="sdp-field">
      <span className="sdp-label">{label}</span>
      <input
        className="sdp-fld"
        type={type}
        value={value ?? ""}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        {...rest}
      />
    </label>
  );
}

export function TextArea({ label, value, onChange, placeholder, rows = 3, ...rest }) {
  return (
    <label className="sdp-field">
      <span className="sdp-label">{label}</span>
      <textarea
        className="sdp-fld"
        value={value ?? ""}
        placeholder={placeholder}
        rows={rows}
        onChange={(e) => onChange(e.target.value)}
        {...rest}
      />
    </label>
  );
}

export function SectionTitle({ icon: Icon, children }) {
  return (
    <h3 className="sdp-section-title">
      {Icon && <Icon className="w-5 h-5" strokeWidth={2} />}
      {children}
    </h3>
  );
}