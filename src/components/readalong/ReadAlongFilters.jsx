import React from "react";
import { Search } from "lucide-react";
import { categoryLabel } from "@/lib/categoryLabels";
import { LEVEL_BANDS } from "@/lib/readingLevels";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const ALL_TOPICS = "__all__";

// Filter bar for the Read-Along Library: age-band chips, then dropdowns for
// reading level (in the level names parents already see), topic (built from the
// books' own themes) and book type, plus a free-text search across title, topics,
// summary and age range.
export default function ReadAlongFilters({
  chips,
  activeBand,
  onSelectBand,
  query,
  onQueryChange,
  levels,
  activeLevel,
  onLevelChange,
  topics,
  activeTopic,
  onTopicChange,
  categories,
  activeCategory,
  onCategoryChange,
  freeOnly = false,
  onToggleFree,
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
        {onToggleFree && (
          <button
            type="button"
            aria-pressed={freeOnly}
            onClick={onToggleFree}
            className={`px-4 py-2 rounded-full text-sm font-semibold transition-colors border ${
              freeOnly
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-card text-foreground border-border hover:border-primary hover:text-primary"
            }`}
          >
            Free
          </button>
        )}
      </div>

      <div className="mt-5 mb-8 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 sm:max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <input
            type="text"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Title, author or genre…"
            aria-label="Search by title, author or genre"
            className="w-full pl-11 pr-4 py-3 rounded-xl border border-border bg-card text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>

        {levels.length > 0 && (
          <Select
            value={activeLevel || ALL_TOPICS}
            onValueChange={(value) => onLevelChange(value === ALL_TOPICS ? "" : value)}
          >
            <SelectTrigger
              aria-label="Filter read-along books by reading level"
              className="w-full sm:w-56 h-auto py-3 rounded-xl"
            >
              <SelectValue placeholder="All reading levels" />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              <SelectItem value={ALL_TOPICS}>All reading levels</SelectItem>
              {levels.map((level) => (
                <SelectItem key={level.id} value={level.id}>
                  {LEVEL_BANDS.find((band) => band.id === level.id)?.name || level.id}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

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

        {categories.length > 0 && (
          <Select
            value={activeCategory || ALL_TOPICS}
            onValueChange={(value) => onCategoryChange(value === ALL_TOPICS ? "" : value)}
          >
            <SelectTrigger
              aria-label="Filter read-along books by book type"
              className="w-full sm:w-48 h-auto py-3 rounded-xl"
            >
              <SelectValue placeholder="All types" />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              <SelectItem value={ALL_TOPICS}>All types</SelectItem>
              {categories.map((category) => (
                <SelectItem key={category} value={category}>
                  {categoryLabel(category)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>
    </>
  );
}