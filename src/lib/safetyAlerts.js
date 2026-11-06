// Timely, location-aware safety alerts for the Family Safety Corner.
//
// Everything is worked out in the browser from the country the visitor picks
// (its region + hemisphere, from the Country record) and the month where they
// are. No location is detected beyond that choice, and nothing is stored or
// sent anywhere.
import { seasonForMonth } from "@/lib/safetySeasonalTips";

// One headline risk per region + season, phrased as "what this month means",
// so it reads differently from the action tips shown underneath it.
const REGION_ALERTS = {
  "North America|spring": {
    icon: "zap",
    title: "Thunderstorm and tornado season is underway",
    body: "Know the safe room in your home — a basement, or an inside room with no windows on the lowest floor.",
  },
  "North America|summer": {
    icon: "wind",
    title: "Hurricane season runs to the end of November",
    body: "Storms form fastest in late summer. Keep the go-bag packed and agree now which way you would leave.",
  },
  "North America|autumn": {
    icon: "flame",
    title: "Heating goes on before the alarms get checked",
    body: "Test every smoke and carbon monoxide alarm before the first cold night, not after it.",
  },
  "North America|winter": {
    icon: "snow",
    title: "Winter storms can cut power for days",
    body: "Keep torches, blankets, water and a charged power bank where you can reach them in the dark.",
  },
  "South Asia|spring": {
    icon: "sun",
    title: "The hottest weeks come before the rains",
    body: "Plan outdoor play for early morning, and keep water where children can help themselves.",
  },
  "South Asia|summer": {
    icon: "umbrella",
    title: "Monsoon flooding is likely this month",
    body: "Agree a meeting point on higher ground and keep your contact sheet in a sealed bag.",
  },
  "South Asia|autumn": {
    icon: "flame",
    title: "Festival candles and fireworks are out",
    body: "Set a clear rule about who lights what, and keep a bucket of water within arm's reach.",
  },
  "South Asia|winter": {
    icon: "wind",
    title: "Cold nights bring heaters and generators indoors",
    body: "Never run a fuel heater in a closed room — carbon monoxide gives no warning.",
  },
  "Oceania|spring": {
    icon: "rain",
    title: "Storm season is building",
    body: "Clear gutters and loose outdoor items now, before the first big front arrives.",
  },
  "Oceania|summer": {
    icon: "flame",
    title: "Bushfire danger is at its peak",
    body: "Check the daily fire danger rating and know your leave-early plan before a hot, windy day.",
  },
  "Oceania|winter": {
    icon: "wind",
    title: "Cyclone season overlaps winter in the tropical north",
    body: "Keep the cyclone kit stocked and the plan fresh, even on clear days.",
  },
  "Oceania|autumn": {
    icon: "rain",
    title: "Autumn rain brings flash flooding on the roads",
    body: "Never drive through water covering a road — turn around and take the longer way.",
  },
  "Europe|summer": {
    icon: "sun",
    title: "Heatwaves are the biggest summer risk for small children",
    body: "Small bodies heat up faster. Shade, fluids and a cooler room matter more than sunscreen alone.",
  },
  "Europe|winter": {
    icon: "wind",
    title: "Cold snaps strain heating and ventilation",
    body: "Ventilate gas heaters, fit a carbon monoxide alarm, and keep one warm room for the whole family.",
  },
  "Europe|autumn": {
    icon: "rain",
    title: "Autumn storms arrive with the darker evenings",
    body: "Check the walk home is lit and that children carry a way to reach you.",
  },
  "Africa|summer": {
    icon: "sun",
    title: "Heat and water safety go together",
    body: "Watch children closely near rivers and tanks during the hot months, and keep water within reach.",
  },
  "South America|summer": {
    icon: "rain",
    title: "The rainy season can cut roads quickly",
    body: "Keep a day of water and food at home, and avoid routes that flood.",
  },
};

// Returns the alerts worth showing for this visitor right now: at most two
// seasonal notices, plus a reminder when the country has no numbers to show.
export function safetyAlerts({
  hemisphere = "north",
  region = "",
  numbers = [],
  date = new Date(),
} = {}) {
  const season = seasonForMonth(date.getMonth() + 1, hemisphere);
  const regional = REGION_ALERTS[`${region}|${season}`];
  const list = regional ? [{ id: "season", ...regional }] : [];

  if (!numbers.length) {
    list.push({
      id: "no-numbers",
      icon: "phone",
      title: "No emergency numbers saved for this country",
      body: "Pick your country above, or add your own numbers once and they will be here next visit.",
      to: "/emergency-contacts",
      action: "Add your numbers",
    });
  }

  return list.slice(0, 2);
}

export function seasonLabel(hemisphere = "north", date = new Date()) {
  return seasonForMonth(date.getMonth() + 1, hemisphere);
}