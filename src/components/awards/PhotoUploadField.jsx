import React from "react";

// The photo control. The file is read into memory by the caller and never leaves
// the browser, which is what the privacy line under the input promises.
export default function PhotoUploadField({ photo, name, error, onPick }) {
  return (
    <div>
      <label htmlFor="award-photo" className="block font-bold text-foreground">
        Upload a photo of the child
      </label>
      <input
        id="award-photo"
        type="file"
        accept="image/jpeg,image/png,image/heic,image/heif,.jpg,.jpeg,.png,.heic,.heif"
        aria-describedby={error ? "award-photo-privacy award-photo-error" : "award-photo-privacy"}
        onChange={(e) => {
          const file = e.target.files?.[0] || null;
          e.target.value = "";
          onPick(file);
        }}
        className="mt-2 block w-full cursor-pointer rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground/80 file:mr-3 file:rounded-lg file:border-0 file:bg-primary file:px-3 file:py-2 file:text-sm file:font-semibold file:text-primary-foreground hover:file:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      />
      <p id="award-photo-privacy" className="mt-2 text-sm text-muted-foreground">
        Your photo stays on this device. We never upload or store it.
      </p>
      {photo ? (
        <div className="mt-3 flex items-center gap-3">
          <img
            src={photo}
            alt={`Photo of ${name.trim() || "the child"}`}
            className="w-14 h-14 rounded-full object-cover border border-border"
          />
          <button
            type="button"
            onClick={() => onPick(null)}
            className="text-sm font-semibold text-primary underline underline-offset-2 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            Remove photo
          </button>
        </div>
      ) : null}
      {error ? (
        <p id="award-photo-error" role="alert" className="mt-2 text-sm font-semibold text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}