import React from "react";

const field =
  "mt-1.5 block w-full rounded-xl border border-border bg-background px-3 py-2.5 text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";

// The three things a parent or teacher types: the child's name, who is giving
// the award, and the date (already filled with today).
export default function AwardFormFields({ name, giver, date, onName, onGiver, onDate }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label htmlFor="award-name" className="block font-bold text-foreground">
          Child’s name
        </label>
        <input
          id="award-name"
          type="text"
          value={name}
          maxLength={60}
          placeholder="e.g. Amara"
          onChange={(e) => onName(e.target.value)}
          className={field}
        />
      </div>
      <div>
        <label htmlFor="award-giver" className="block font-bold text-foreground">
          Given by <span className="font-normal text-muted-foreground">(optional)</span>
        </label>
        <input
          id="award-giver"
          type="text"
          value={giver}
          maxLength={60}
          placeholder="Parent, teacher or class"
          onChange={(e) => onGiver(e.target.value)}
          className={field}
        />
      </div>
      <div>
        <label htmlFor="award-date" className="block font-bold text-foreground">
          Date <span className="font-normal text-muted-foreground">(optional)</span>
        </label>
        <input
          id="award-date"
          type="date"
          value={date}
          onChange={(e) => onDate(e.target.value)}
          className={field}
        />
      </div>
    </div>
  );
}