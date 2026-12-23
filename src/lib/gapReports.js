// Published read-only gap analysis and kids-shelf design reports (Dec 2026).
import combinedMd from "@/content/gap-reports/content-gap-combined.md?raw";
import analysisMd from "@/content/gap-reports/content-gap-analysis.md?raw";
import scoresMd from "@/content/gap-reports/content-gap-scores.md?raw";
import ages1to8Md from "@/content/gap-reports/gap-ages-1-8.md?raw";
import ages8to12Md from "@/content/gap-reports/gap-ages-8-12.md?raw";
import ages9to12Md from "@/content/gap-reports/gap-ages-9-12.md?raw";
import ages13PlusMd from "@/content/gap-reports/gap-ages-13-plus.md?raw";
import ages18PlusMd from "@/content/gap-reports/gap-ages-18-plus.md?raw";
import kidsShelfMd from "@/content/gap-reports/kids-shelf-block-design.md?raw";

export function stripFrontmatter(markdown) {
  if (!markdown.startsWith("---\n")) return markdown;
  const end = markdown.indexOf("\n---\n", 4);
  if (end === -1) return markdown;
  return markdown.slice(end + 5);
}

/** @type {{ slug: string, title: string, summary: string, group: 'overview' | 'age' | 'design', markdown: string }[]} */
export const GAP_REPORTS = [
  {
    slug: "combined",
    title: "Combined content-gap report by age group",
    summary: "One-page rollup of the five age-band gap reports and the 500-book sourcing note.",
    group: "overview",
    markdown: stripFrontmatter(combinedMd),
  },
  {
    slug: "analysis",
    title: "Content gap analysis: Access Labs and eight reading platforms",
    summary: "What Access Labs publishes today versus Kindle, Epic, Hoopla, and five other platforms.",
    group: "overview",
    markdown: stripFrontmatter(analysisMd),
  },
  {
    slug: "scores",
    title: "Content gap scores",
    summary: "0–5 gap scores by category, with competitor shelf context.",
    group: "overview",
    markdown: stripFrontmatter(scoresMd),
  },
  {
    slug: "ages-1-8",
    title: "Gap report: ages 1 to 8",
    summary: "Children's inventory, missing mix, and recommendations for the youngest shelf.",
    group: "age",
    markdown: stripFrontmatter(ages1to8Md),
  },
  {
    slug: "ages-8-12",
    title: "Gap report: ages 8 to 12",
    summary: "Chapter series, graphic novels, and nonfiction gaps versus named competitors.",
    group: "age",
    markdown: stripFrontmatter(ages8to12Md),
  },
  {
    slug: "ages-9-12",
    title: "Gap report: ages 9 to 12",
    summary: "Ages 9–12 chip titles, overlap with 13+, and sourcing priorities.",
    group: "age",
    markdown: stripFrontmatter(ages9to12Md),
  },
  {
    slug: "ages-13-plus",
    title: "Gap report: 13+",
    summary: "Teen shelf gaps: YA fiction, graphic novels, audiobooks, and nonfiction.",
    group: "age",
    markdown: stripFrontmatter(ages13PlusMd),
  },
  {
    slug: "ages-18-plus",
    title: "Gap report: 18+",
    summary: "Adult catalog posture: do not grow an 18+ shelf on Access Labs.",
    group: "age",
    markdown: stripFrontmatter(ages18PlusMd),
  },
  {
    slug: "kids-shelf-block-design",
    title: "Kids shelf block design",
    summary: "Design-only notes for query filtering on /childrens-books; login age gate on hold.",
    group: "design",
    markdown: stripFrontmatter(kidsShelfMd),
  },
];

export function gapReportBySlug(slug) {
  return GAP_REPORTS.find((report) => report.slug === slug) || null;
}

export const GAP_REPORT_GROUPS = [
  { id: "overview", label: "Overview" },
  { id: "age", label: "By age band" },
  { id: "design", label: "Children's shelf design" },
];