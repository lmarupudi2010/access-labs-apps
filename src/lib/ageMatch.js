// Age-range matching for the "Recommended for You" shelf. Parses free-text
// age strings ("4-6", "Ages 4 to 6", "Preschool (3-5)") into a numeric range
// and tests overlap; falls back to case-insensitive substring matching when
// no numbers are present.

export function parseAgeRange(str) {
  if (!str) return null;
  const nums = String(str).match(/\d+(\.\d+)?/g);
  if (!nums || nums.length === 0) return null;
  const first = Number(nums[0]);
  const last = Number(nums[nums.length - 1]);
  return [Math.min(first, last), Math.max(first, last)];
}

export function ageMatches(bookAgeRange, userAgeGroup) {
  if (!bookAgeRange || !userAgeGroup) return false;
  const b = parseAgeRange(bookAgeRange);
  const u = parseAgeRange(userAgeGroup);
  if (b && u) return b[0] <= u[1] && u[0] <= b[1]; // ranges overlap
  const lb = bookAgeRange.toLowerCase();
  const lu = userAgeGroup.toLowerCase();
  return lb.includes(lu) || lu.includes(lb);
}