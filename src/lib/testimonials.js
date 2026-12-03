import { base44 } from "@/api/base44Client";

// Real quotes only. An admin types each one in on Admin → Testimonials; nothing
// here generates, invents or averages anything. The public section stays hidden
// until at least this many approved quotes exist, so the site never shows a
// lonely one-line "testimonial" that looks made up.
export const MIN_TESTIMONIALS = 3;

export async function fetchTestimonials() {
  const rows = await base44.entities.Testimonial.filter({ isApproved: true }, "sortOrder", 50);
  const items = rows?.items || rows || [];
  return items.filter(
    (item) => String(item.quote || "").trim() && String(item.name || "").trim()
  );
}

export function starsOf(rating) {
  const n = Math.round(Number(rating));
  return Number.isFinite(n) && n >= 1 && n <= 5 ? n : 0;
}