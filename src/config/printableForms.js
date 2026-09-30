// Field templates for "Fill online + save to profile".
//
// One template per fillable printable, matched against the product title.
// Products with no template here are download-only, so no Fill button is
// offered for them — Nutrition Card Set is deliberately absent.

const WEEK = [
  { key: "mon", label: "Monday" },
  { key: "tue", label: "Tuesday" },
  { key: "wed", label: "Wednesday" },
  { key: "thu", label: "Thursday" },
  { key: "fri", label: "Friday" },
  { key: "sat", label: "Saturday" },
  { key: "sun", label: "Sunday" },
];

const text = (key, label, placeholder) => ({ key, label, type: "text", placeholder });
const box = (key, label) => ({ key, label, type: "checkbox" });

const SAFETY_CHECKS = [
  ["smoke_alarms", "Smoke alarms work and are tested monthly"],
  ["carbon_monoxide", "Carbon monoxide alarm fitted near sleeping areas"],
  ["emergency_numbers", "Emergency numbers are written down and easy to find"],
  ["safe_adults", "Every child can name two safe adults"],
  ["medicines_locked", "Medicines and cleaning products are locked away"],
  ["car_seats", "Car seats and boosters still fit correctly"],
  ["water_safety", "Children are never left alone near water"],
  ["online_agreement", "We have agreed screen and online rules together"],
  ["meeting_point", "The family knows where to meet if we get separated"],
  ["first_aid_kit", "A first aid kit is stocked and in a known place"],
  ["fire_plan", "We have practised getting out of the house safely"],
  ["bedtime_check", "Doors, windows and appliances are checked at bedtime"],
];

const WELLNESS_PROMPTS = [
  ["well_felt", "How I felt today"],
  ["well_win", "One win, however small"],
  ["well_hard", "One thing that felt hard"],
  ["well_let_go", "One thing I'm letting go of"],
  ["well_tomorrow", "One kind thing I'll do for myself tomorrow"],
];

export const PRINTABLE_FORMS = [
  {
    match: "weekly meal planner",
    title: "Weekly Meal Planner",
    intro: "Plan the week's meals. Fill in as much or as little as you like.",
    sections: WEEK.map((day) => ({
      title: day.label,
      fields: [
        text(`${day.key}_breakfast`, "Breakfast", "Oats, fruit…"),
        text(`${day.key}_lunch`, "Lunch", "Leftovers, wraps…"),
        text(`${day.key}_dinner`, "Dinner", "Dal and rice…"),
        text(`${day.key}_snacks`, "Snacks", "Nuts, yoghurt…"),
      ],
    })),
  },
  {
    match: "positive habit tracker",
    title: "Positive Habit Tracker",
    intro: "Name up to five habits, then tick the days you practised them.",
    sections: [1, 2, 3, 4, 5].map((n) => ({
      title: `Habit ${n}`,
      fields: [
        text(`habit_${n}`, "Habit", n === 1 ? "e.g. Read together" : ""),
        ...WEEK.map((day) => box(`habit_${n}_${day.key}`, day.label)),
      ],
    })),
  },
  {
    match: "wellness journal",
    title: "Wellness Journal",
    intro: "A few quiet minutes for you. Write as much or as little as you like.",
    sections: [
      {
        title: "Today",
        fields: [{ key: "entry_date", label: "Date", type: "date" }],
      },
      {
        title: "Prompts",
        fields: WELLNESS_PROMPTS.map(([key, label]) => ({
          key,
          label,
          type: "textarea",
        })),
      },
    ],
  },
  {
    match: "family safety checklist",
    title: "Family Safety Checklist",
    intro: "Walk through your home together and tick what is already in place.",
    sections: [
      {
        title: "Around the home and online",
        fields: SAFETY_CHECKS.map(([key, label]) => box(key, label)),
      },
    ],
  },
  {
    match: "kids safety workbook",
    title: "Kids Safety Workbook",
    intro: "Fill it in together — short answers are perfect.",
    sections: [
      {
        title: "My safe adults",
        fields: [
          text("safe_adult_1", "Safe adult 1"),
          text("safe_adult_2", "Safe adult 2"),
          text("safe_adult_3", "Safe adult 3"),
        ],
      },
      {
        title: "Our family plan",
        fields: [
          text("meeting_point", "Our meeting point if we get separated"),
          text("emergency_number", "Emergency number we know by heart"),
          box("knows_address", "My child knows our home address"),
          box("knows_phone", "My child knows a parent's phone number"),
          box("practised_rules", "We have practised these rules together"),
          text("safety_rule", "One safety rule we practise at home"),
        ],
      },
    ],
  },
];