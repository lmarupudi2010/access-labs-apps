// Only reviews linked to a real account count. Sample and seeded rows carry no
// `user_id`: they are hidden on book and product pages and stay out of the star
// average and the review count.
// A review counts only when an admin has approved it (status "approved", the
// site's published state) and the legacy isApproved mirror agrees. Both are
// written together by Admin → Reviews; a row that does not carry both is not
// published and never reaches a rating, a count or a page.
export function linkedReviews(rows) {
  return (rows || []).filter(
    (r) => !!r.user_id && r.status === "approved" && r.isApproved === true
  );
}

export function reviewSummary(rows) {
  const list = linkedReviews(rows);
  const average = list.length
    ? list.reduce((sum, r) => sum + (r.rating || 0), 0) / list.length
    : 0;
  return { list, average, count: list.length };
}