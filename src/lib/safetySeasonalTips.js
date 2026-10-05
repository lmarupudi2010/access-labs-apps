// Seasonal safety tips for the Family Safety Printables hub. Short, original
// advice lines keyed by season (flipped by hemisphere) with optional region
// overlays for local climate. Shown alongside the in-season printable strip so
// families see what's worth doing this month, wherever they are.

export const SEASON_TIPS = {
  spring: {
    label: "Spring",
    tips: [
      { icon: "bell", text: "Check smoke alarm batteries as part of your spring clean — test every alarm and replace any older than 10 years." },
      { icon: "route", text: "Walk your fire-escape route with the children now that windows and doors are opening again." },
      { icon: "phone", text: "Refresh your emergency contacts list — schools and carers often change at the start of a new term." },
      { icon: "heart", text: "Pollen and allergies peak now — note any new reactions on your child's medical card." },
    ],
  },
  summer: {
    label: "Summer",
    tips: [
      { icon: "car", text: "Never leave children alone in a parked car, even with a window down — the inside heats up in minutes." },
      { icon: "droplets", text: "Keep water within reach and remind children to sip before they feel thirsty." },
      { icon: "sun", text: "Check the UV forecast and apply sunscreen 20 minutes before going outside." },
      { icon: "flame", text: "Move candles and matches out of reach as evenings turn warmer and windows stay open." },
    ],
  },
  autumn: {
    label: "Autumn",
    tips: [
      { icon: "thermometer", text: "Test your heating before the first cold snap — dust off heaters and check cords for fraying." },
      { icon: "route", text: "Walk through your home in the dark to spot trip hazards you miss in daylight, before the clocks change." },
      { icon: "plug", text: "Refresh your power-outage kit — torches, batteries and a charged phone power bank." },
      { icon: "leaf", text: "Clear dry leaves from gutters and around the home before storm season arrives." },
    ],
  },
  winter: {
    label: "Winter",
    tips: [
      { icon: "flame", text: "Keep heaters at least a metre from anything that can burn, and never dry clothes on them." },
      { icon: "wind", text: "Carbon monoxide is silent — never use a grill or generator indoors, even with a door open." },
      { icon: "car", text: "Stock a blanket, water and snacks in the car for unexpected delays in the cold." },
      { icon: "heart", text: "Check on elderly neighbours during cold snaps, and keep children's hands warm and dry outdoors." },
    ],
  },
};

// Region-specific overlays, shown first when the visitor's region matches.
// `region` is the broad label from the Country entity (e.g. "South Asia").
export function regionTips(region, season) {
  const r = (region || "").trim();
  const pick = (arr) => arr.map((t) => ({ ...t, region: true }));
  if (r === "South Asia" && season === "summer") {
    return pick([
      { icon: "umbrella", text: "Monsoon arrives now — keep your family's flood meeting point and emergency numbers where everyone can find them." },
    ]);
  }
  if (r === "South Asia" && season === "autumn") {
    return pick([
      { icon: "sparkles", text: "Festival season brings candles and fireworks — talk through fire safety with children before the celebrations begin." },
    ]);
  }
  if (r === "Oceania" && season === "summer") {
    return pick([
      { icon: "flame", text: "Bushfire risk is highest now — know your leave-early plan and check the daily fire danger rating." },
    ]);
  }
  if (r === "Oceania" && season === "winter") {
    return pick([
      { icon: "wind", text: "Cyclone season overlaps winter in the tropical north — keep your cyclone kit stocked and your plan fresh." },
    ]);
  }
  if (r === "North America" && season === "summer") {
    return pick([
      { icon: "wind", text: "Hurricane season peaks now — review your evacuation route and restock your go-bag." },
    ]);
  }
  if (r === "North America" && season === "winter") {
    return pick([
      { icon: "snow", text: "Winter storms can cut power for days — keep torches, blankets and non-perishable food ready." },
    ]);
  }
  if (r === "Europe" && season === "winter") {
    return pick([
      { icon: "wind", text: "Cold snaps strain heating — ventilate gas heaters and fit a carbon monoxide alarm." },
    ]);
  }
  return [];
}

// Month (1-12) → season, flipped for the southern hemisphere.
export function seasonForMonth(month, hemisphere = "north") {
  const m = ((month - 1) % 12) + 1;
  const north = (mm) =>
    mm >= 3 && mm <= 5 ? "spring" : mm >= 6 && mm <= 8 ? "summer" : mm >= 9 && mm <= 11 ? "autumn" : "winter";
  const s = north(m);
  if (hemisphere === "south") {
    return { spring: "autumn", summer: "winter", autumn: "spring", winter: "summer" }[s];
  }
  return s;
}