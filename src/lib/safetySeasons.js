// Region-aware seasonal logic for the Family Safety Printables. A sheet is "in
// season now" when its season_months (for the visitor's hemisphere) include the
// current month AND it applies to the visitor's region/country. Replaces the old
// India-only title-matching with a data-driven version keyed on the new scope /
// hazards / season_months fields.

export const HAZARD_META = {
  "hurricane-cyclone-typhoon": { label: "Hurricane / cyclone / typhoon season", icon: "wind" },
  "flood-monsoon": { label: "Monsoon & flood season", icon: "rain" },
  "heatwave": { label: "Heatwave season", icon: "sun" },
  "earthquake": { label: "Earthquake readiness", icon: "activity" },
  "tsunami": { label: "Tsunami readiness", icon: "waves" },
  "wildfire-bushfire": { label: "Wildfire / bushfire season", icon: "flame" },
  "winter-storm": { label: "Winter storm season", icon: "snow" },
  "power-outage": { label: "Power outage readiness", icon: "zap" },
  "thunderstorm": { label: "Thunderstorm season", icon: "rain" },
  "celebration": { label: "Seasonal celebrations", icon: "sparkles" },
  "seasonal": { label: "In season now", icon: "sparkles" },
};

// Returns [{ record, hazard }] for every published sheet in season now for the
// visitor's hemisphere + region + country. A sheet with no countries and no
// regions is treated as universal-seasonal (shown everywhere it is in season).
export function seasonalNowItems(
  items,
  { hemisphere = "north", region = "", countryCode = "", date = new Date() } = {}
) {
  const month = date.getMonth() + 1;
  const out = [];
  for (const it of items || []) {
    if (!it || it.status !== "published") continue;
    if (it.scope !== "hazard" && it.scope !== "celebration") continue;
    const months =
      hemisphere === "south" ? it.season_months_south || [] : it.season_months_north || [];
    if (!months.includes(month)) continue;
    if (it.countries && it.countries.length) {
      if (!countryCode || !it.countries.includes(countryCode)) continue;
    } else if (it.regions && it.regions.length) {
      if (region && !it.regions.includes(region)) continue;
    }
    const hazard =
      (it.hazards && it.hazards[0]) || (it.scope === "celebration" ? "celebration" : "seasonal");
    out.push({ record: it, hazard });
  }
  return out;
}

// Legacy exports kept for backward compatibility — the new strip is region-aware
// and no longer title-matches. These return null so any stale import is harmless.
export function seasonOf() {
  return null;
}
export function featuredSeason() {
  return null;
}