// Field templates for "Fill online + save to profile".
//
// One template per fillable printable, matched against the product title.
// Products with no template here are download-only, so no Fill button is
// offered for them.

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
const day = (key, label) => ({ key, label, type: "date" });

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
  {
    match: "my safe adults worksheet",
    title: "My Safe Adults Worksheet",
    intro: "Fill this in together — naming the grown-ups your child can always go to.",
    sections: [
      {
        title: "Grown-ups I can go to",
        fields: [
          text("home_adult", "A grown-up at home"),
          text("school_adult", "A grown-up at school"),
          text("neighbour_adult", "A grown-up in our neighbourhood"),
          text("other_adult", "Another grown-up we trust"),
        ],
      },
      {
        title: "What I can say",
        fields: [
          text("words_to_use", "Words I can use if something feels wrong"),
          text("family_rule", "Our family safety rule"),
        ],
      },
      {
        title: "We talked about this together",
        fields: [
          box("knows_two_adults", "My child can name two safe adults"),
          box("knows_words", "My child knows what to say and who to tell"),
          day("talked_on", "Date we talked about it"),
        ],
      },
    ],
  },
  {
    match: "emergency contacts card",
    title: "Emergency Contacts Card",
    intro:
      "Fill in the numbers your family would need, then keep a copy in the kitchen, the car and a school bag.",
    sections: [
      {
        title: "In an emergency, call",
        fields: [
          text("emergency_services", "Emergency services", "112"),
          text("parent_1", "Parent or carer 1"),
          text("parent_2", "Parent or carer 2"),
          text("doctor", "Family doctor"),
        ],
      },
      {
        title: "People we can count on",
        fields: [
          text("relative", "Nearest relative"),
          text("neighbour", "Trusted neighbour"),
          text("school", "School or childcare"),
          text("child_name", "Child's name"),
        ],
      },
      {
        title: "Good to know",
        fields: [
          text("home_address", "Home address"),
          text("medical_notes", "Allergies or medical notes"),
          text("call_first", "Who to call first"),
        ],
      },
    ],
  },
  {
    match: "family screen time agreement",
    title: "Family Screen-Time Agreement",
    intro: "Sit down together and agree the screen rules — then everyone signs it.",
    sections: [
      {
        title: "Our agreement",
        fields: [
          text("daily_limit", "Screen time we agree on each day", "e.g. 1 hour on school days"),
          text("when_screens", "When screens happen", "After homework and outdoor play"),
          text("where_overnight", "Where devices live overnight", "Charging in the kitchen"),
          text("screen_free", "Screen-free times we protect", "Mealtimes and the hour before bed"),
          text("what_instead", "What we do instead", "Board games, books, bikes"),
          text("if_forgotten", "If we forget the agreement, we…"),
        ],
      },
      {
        title: "We agree to this",
        fields: [
          text("child_signature", "Child's name"),
          text("parent_signature", "Parent or carer's name"),
          day("agreed_on", "Date we agreed it"),
          box("talked_together", "We decided this together, not handed it down"),
          box("review_soon", "We'll look at it again in a month"),
        ],
      },
    ],
  },
  {
    match: "nutrition card set",
    title: "Nutrition Card Set",
    intro:
      "Fill in your family's nutrition cards — the foods you love, a portion guide for your child, and the swaps you'll try.",
    sections: [
      {
        title: "Our plate — foods we love",
        fields: [
          text("fruits_veg", "Fruit and vegetables", "Carrot sticks, berries…"),
          text("grains", "Grains and starches", "Wholemeal bread, rice, oats…"),
          text("protein", "Protein foods", "Eggs, beans, chicken…"),
          text("calcium", "Dairy or calcium foods", "Milk, yoghurt, fortified plant milk…"),
          text("healthy_fats", "Healthy fats", "Olive oil, avocado, nut butter…"),
        ],
      },
      {
        title: "Portion guide for our child",
        fields: [
          text("child_age", "Child's age", "e.g. 5 years"),
          text("veg_portion", "Vegetables — a portion is about…", "A handful"),
          text("grain_portion", "Grains — a portion is about…", "One cupped hand"),
          text("protein_portion", "Protein — a portion is about…", "The size of their palm"),
          text("calcium_portion", "Dairy or calcium — a portion is about…", "One small glass"),
        ],
      },
      {
        title: "Healthy swaps we'll try",
        fields: [
          text("swap_1_from", "Swap 1 — instead of…", "Sugary cereal"),
          text("swap_1_to", "Swap 1 — we'll try…", "Oats with fruit"),
          text("swap_2_from", "Swap 2 — instead of…", "Crisps"),
          text("swap_2_to", "Swap 2 — we'll try…", "Popcorn or veg sticks"),
          text("swap_3_from", "Swap 3 — instead of…", "Fizzy drinks"),
          text("swap_3_to", "Swap 3 — we'll try…", "Water with fruit"),
        ],
      },
      {
        title: "Our goal this week",
        fields: [
          box("water_meals", "Water with every meal"),
          box("veg_dinner", "Vegetables at dinner each day"),
          box("fruit_snack", "Fruit or veg at every snack"),
          text("our_goal", "One nutrition goal for our family"),
        ],
      },
    ],
  },
];