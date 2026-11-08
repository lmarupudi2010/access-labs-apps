import React, { useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

// Quick way into a class: a teacher types the class code they gave their
// students and lands straight on that class's roster, books and progress,
// instead of hunting for it in the list below.
export default function ClassCodeSearch({ classrooms, onFound }) {
  const [code, setCode] = useState("");
  const [message, setMessage] = useState(null);

  const handleSubmit = (event) => {
    event.preventDefault();
    const wanted = code.trim().toUpperCase();
    if (!wanted) {
      setMessage({ tone: "hint", text: "Enter the class code you shared with your students." });
      return;
    }
    if (classrooms.length === 0) {
      setMessage({ tone: "error", text: "You have no classes yet — create one first." });
      return;
    }
    const match = classrooms.find(
      (room) => String(room.classCode || "").toUpperCase() === wanted
    );
    if (!match) {
      setMessage({ tone: "error", text: `No class of yours uses the code ${wanted}.` });
      return;
    }
    setCode(match.classCode);
    setMessage({ tone: "ok", text: `Showing ${match.className}.` });
    onFound?.(match.id);
  };

  const messageClass =
    message?.tone === "error"
      ? "text-destructive"
      : message?.tone === "ok"
        ? "text-primary"
        : "text-muted-foreground";

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="font-heading text-lg font-bold text-foreground">Find your class materials</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Type the class code you gave your students to open that class's roster, books and progress.
      </p>
      <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-2 sm:flex-row">
        <label htmlFor="class-code-search" className="sr-only">
          Class code
        </label>
        <Input
          id="class-code-search"
          value={code}
          onChange={(event) => {
            setCode(event.target.value);
            setMessage(null);
          }}
          placeholder="Class code, e.g. K4QM2P"
          autoComplete="off"
          spellCheck={false}
          className="uppercase tracking-widest sm:flex-1"
        />
        <Button type="submit" className="gap-2">
          <Search className="w-4 h-4" /> Find class
        </Button>
      </form>
      {message && (
        <p role="status" className={`mt-3 text-sm font-semibold ${messageClass}`}>
          {message.text}
        </p>
      )}
    </section>
  );
}