import { Link } from "react-router-dom";
import { PRINT_TABS } from "@/lib/printTabs";

// The four Print sections, as tabs. Each one is a real page, so the address
// matches the tab a family opened.
export default function PrintSectionTabs({ current }) {
  return (
    <nav className="mt-6 flex flex-wrap gap-2" aria-label="Print">
      {PRINT_TABS.map((tab) => {
        const active = tab.id === current;
        return (
          <Link
            key={tab.id}
            to={tab.to}
            aria-current={active ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
              active
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-foreground hover:border-primary hover:text-primary"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
