// Seasons for the India-focused safety sheets, and the rule that decides which
// one the "Seasonal now" strip features on a given day. Kept in one place so the
// windows are written down exactly once.

export const SEASONAL_CATEGORY = "India Seasonal Safety";

// Order matters: when two seasons share a month (Cyclone and Festivals both run
// through October to December) the first one listed is the one featured.
export const SP_SEASONS = [
  {
    key: "heatwave",
    label: "Heatwave season",
    window: "April–June",
    months: [4, 5, 6],
    match: /heat\s?-?\s?wave|heatstroke|heat stroke|summer heat/i,
  },
  {
    key: "monsoon",
    label: "Monsoon & flood season",
    window: "June–September",
    months: [6, 7, 8, 9],
    match: /monsoon|flood|heavy rain/i,
  },
  {
    key: "cyclone",
    label: "Cyclone season",
    window: "October–December",
    months: [10, 11, 12],
    match: /cyclone|storm surge|high wind/i,
  },
  {
    key: "festivals",
    label: "Festival season",
    window: "October–January",
    months: [10, 11, 12, 1],
    match: /festival|diwali|deepavali|holi|kite|sankranti|pongal/i,
  },
];

// Only sheets in the seasonal category belong to a season, and the season is
// read from the title — no extra field for editors to keep in step.
export function seasonOf(record) {
  if (!record || record.category !== SEASONAL_CATEGORY) return null;
  const title = String(record.title || "");
  return SP_SEASONS.find((season) => season.match.test(title)) || null;
}

function liveSeasonal(records) {
  return (records || [])
    .filter((record) => record && record.status === "published")
    .map((record) => ({ record, season: seasonOf(record) }))
    .filter((entry) => entry.season);
}

// The season to feature: the one running now when it has live sheets, otherwise
// the next season on the calendar that does. A season with no live sheet is
// skipped entirely, so the strip stays hidden rather than pointing at a draft.
export function featuredSeason(records, date = new Date()) {
  const entries = liveSeasonal(records);
  if (!entries.length) return null;

  const month = date.getMonth() + 1;
  const itemsFor = (season) =>
    entries.filter((entry) => entry.season.key === season.key).map((entry) => entry.record);

  const running = SP_SEASONS.find(
    (season) => season.months.includes(month) && itemsFor(season).length > 0
  );
  if (running) return { season: running, state: "active", items: itemsFor(running) };

  for (let offset = 1; offset <= 11; offset += 1) {
    const upcoming = ((month - 1 + offset) % 12) + 1;
    const season = SP_SEASONS.find(
      (candidate) => candidate.months.includes(upcoming) && itemsFor(candidate).length > 0
    );
    if (season) return { season, state: "upcoming", items: itemsFor(season) };
  }

  return null;
}