// Recommendation engine for the Family Safety Printables. Scores every
// published sheet against the visitor's detected country and regional
// emergency needs — country, region, in-season hazards, traffic side, paper
// size and language — and returns a ranked list with a short human reason for
// each pick. Pure and deterministic; no network calls.

// One month's season check, honouring the visitor's hemisphere.
function inSeasonNow(it, hemisphere, month) {
  const months =
    hemisphere === "south" ? it.season_months_south || [] : it.season_months_north || [];
  return months.includes(month);
}

// Score a single published printable against the visitor context. Returns
// null when the sheet is not relevant to the visitor's country/region (so it
// is never recommended to someone it does not apply to).
function scoreItem(it, ctx, month) {
  const code = ctx.code || "";
  const region = ctx.region || "";
  const hemisphere = ctx.hemisphere || "north";
  const trafficSide = ctx.trafficSide || "right";
  const paperSize = ctx.paperSize || "a4";
  const defaultLanguage = ctx.defaultLanguage || "English";
  const selectedLanguage = ctx.language || "";
  const countryLabel = ctx.countryLabel || "";

  // Gating — country-specific sheets must match the visitor's country.
  if (it.countries && it.countries.length) {
    if (code && !it.countries.includes(code)) return null;
  }
  // Region-specific sheets (no country pin) must match the visitor's region.
  if ((!it.countries || !it.countries.length) && it.regions && it.regions.length) {
    if (region && !it.regions.includes(region)) return null;
  }

  let score = 0;
  const reasons = [];

  if (it.countries && it.countries.length && code && it.countries.includes(code)) {
    score += 40;
    reasons.push({ p: 1, label: countryLabel ? `Picked for families in ${countryLabel}` : "Picked for your country" });
  }

  if ((!it.countries || !it.countries.length) && it.regions && it.regions.length) {
    if (region && it.regions.includes(region)) {
      score += 20;
      reasons.push({ p: 4, label: "Made for your region" });
    } else if (!region) {
      score += 5; // unknown region — mild relevance
    }
  }

  const seasonal =
    (it.scope === "hazard" || it.scope === "celebration") && inSeasonNow(it, hemisphere, month);
  if (seasonal) {
    score += 30;
    reasons.push({ p: 2, label: "In season where you are now" });
  }
  if (it.hazards && it.hazards.length && seasonal) {
    score += 15;
    reasons.push({ p: 3, label: "Matches a hazard in season for your region" });
  }

  if (it.traffic_side_variant && it.traffic_side_variant !== "none") {
    if (it.traffic_side_variant === trafficSide) {
      score += 12;
      reasons.push({
        p: 5,
        label: `Drawn for ${trafficSide === "left" ? "left-hand" : "right-hand"} traffic`,
      });
    }
  } else {
    score += 2;
  }

  const hasA4 = !!(it.pdf_a4_colour || it.pdf_a4_bw);
  const hasLetter = !!(it.pdf_letter_colour || it.pdf_letter_bw);
  if (paperSize === "a4" && hasA4) {
    score += 8;
    reasons.push({ p: 6, label: "Ready to print on A4" });
  } else if (paperSize === "letter" && hasLetter) {
    score += 8;
    reasons.push({ p: 6, label: "Ready to print on US Letter" });
  }

  if (it.language) {
    if (it.language === defaultLanguage) {
      score += 15;
      reasons.push({ p: 4, label: `Available in ${it.language}` });
    } else if (selectedLanguage && it.language === selectedLanguage) {
      score += 10;
    }
  }

  if (it.is_fillable) score += 4;
  if (it.is_weekly_free) score += 6;
  if (it.download_count && it.download_count > 0) score += Math.min(it.download_count, 50) / 10;

  reasons.sort((a, b) => a.p - b.p);
  const reason =
    reasons.slice(0, 2).map((r) => r.label).join(" · ") || "Recommended for your family";

  return { item: it, score, reason };
}

// Rank published printables for the visitor. `context` mirrors the fields
// exposed by useCountryContext (code, region, hemisphere, trafficSide,
// paperSize, defaultLanguage, language, countryLabel).
export function recommendSafetyPrintables(items, context = {}, opts = {}) {
  const date = opts.date || new Date();
  const limit = opts.limit || 4;
  const month = date.getMonth() + 1;

  const scored = [];
  for (const it of items || []) {
    if (!it || it.status !== "published") continue;
    const s = scoreItem(it, context, month);
    if (s) scored.push(s);
  }

  scored.sort(
    (a, b) => b.score - a.score || (b.item.download_count || 0) - (a.item.download_count || 0)
  );
  return scored.slice(0, limit);
}