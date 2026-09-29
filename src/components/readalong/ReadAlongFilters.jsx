import React from "react";
import { Search } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const ALL_TOPICS = "__all__";

// Filter bar for the Read-Along Library: age-range chips, a topic dropdown
// built from the books' own themes, and a free-text search across title,
// topics, summary and age range.
export default function ReadAlongFilters({
  chips,
  activeBand,
  onSelectBand,
  query,
  onQueryChange,
  topics,
  activeTopic,
  onTopicChange,
}) {
  return (
    <>
      <div className="mt-8 flex flex-wrap items-center gap-2">
        {chips.map((chip) => (
          <button
            key={chip.key}
            type="button"
            onClick={() => onSelectBand(chip.key)}
            className={`px-4 py-2 rounded-full text-sm font-semibold transition-colors border ${
              activeBand === chip.key
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-card text-foreground border-border hover:border-primary hover:text-primary"
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>

      <div className="mt-5 mb-8 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 sm:max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <input
            type="text"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Search by title or topic…"
            aria-label="Search read-along books by title or topic"
            className="w-full pl-11 pr-4 py-3 rounded-xl border border-border bg-card text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>

        <Select
          value={activeTopic || ALL_TOPICS}
          onValueChange={(value) => onTopicChange(value === ALL_TOPICS ? "" : value)}
        >
          <SelectTrigger
            aria-label="Filter read-along books by topic"
            className="w-full sm:w-60 h-auto py-3 rounded-xl"
          >
            <SelectValue placeholder="All topics" />
          </SelectTrigger>
          <SelectContent className="max-h-72">
            <SelectItem value={ALL_TOPICS}>All topics</SelectItem>
            {topics.map((topic) => (
              <SelectItem key={topic} value={topic}>
                {topic}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </>
  );
}