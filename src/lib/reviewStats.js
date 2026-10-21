// Only reviews linked to a real account count. Sample and seeded rows carry no
// `user_id`: they are hidden on book and product pages and stay out of the star
// average and the review count.
export function linkedReviews(rows) {
  return (rows || []).filter((r) => !!r.user_id);
}

export function reviewSummary(rows) {
  const list = linkedReviews(rows);
  const average = list.length
    ? list.reduce((sum, r) => sum + (r.rating || 0), 0) / list.length
    : 0;
  return { list, average, count: list.length };
}