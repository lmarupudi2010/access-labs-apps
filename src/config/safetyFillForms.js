// Field templates for the browser fill-in tools. Nothing here is sent
// anywhere: the values live in component state and are drawn straight into a
// PDF on the device.
//
// `layout: "cards"` prints 85 x 54 mm cards with crop marks (wallet cards and
// fridge cards); `layout: "sheet"` prints a full page.

export const COUNTRIES = [
  {
    code: "IN",
    label: "India",
    numbers: [
      { key: "emergency_services", label: "Emergency services", value: "112" },
      { key: "helpline", label: "Childline", value: "1098" },
    ],
  },
  {
    code: "US",
    label: "United States",
    numbers: [{ key: "emergency_services", label: "Emergency services", value: "911" }],
  },
  {
    code: "GB",
    label: "United Kingdom",
    numbers: [{ key: "emergency_services", label: "Emergency services", value: "999 or 112" }],
  },
  {
    code: "OTHER",
    label: "Other (I'll fill these in)",
    numbers: [
      { key: "emergency_services", label: "Emergency services", value: "" },
      { key: "helpline", label: "Childline or another helpline", value: "" },
    ],
  },
];

const field = (key, label, placeholder) => ({ key, label, placeholder: placeholder || "" });

export const SAFETY_FILL_FORMS = [
  {
    id: "family-emergency-contacts",
    title: "Family Emergency Contacts",
    blurb:
      "One page with everyone your family would need to reach — filled in and printed in your browser.",
    ages: "All ages",
    layout: "sheet",
    countryNumbers: true,
    sections: [
      {
        title: "Our family",
        icon: "home",
        fields: [
          field("family_name", "Family name", "The Sharma family"),
          field("home_address", "Home address"),
          field("child_names", "Children's names"),
        ],
      },
      {
        title: "Grown-ups to call",
        icon: "phone",
        fields: [
          field("parent_1", "Parent or carer 1", "Name and number"),
          field("parent_2", "Parent or carer 2", "Name and number"),
          field("other_adult", "Another trusted adult", "Name and number"),
        ],
      },
      {
        title: "People who help us",
        icon: "shield",
        fields: [
          field("doctor", "Family doctor", "Name and number"),
          field("neighbour", "Trusted neighbour", "Name and number"),
          field("school", "School or childcare", "Name and number"),
        ],
      },
      {
        title: "Good to know in an emergency",
        icon: "cross",
        fields: [
          field("medical_notes", "Allergies or medical notes", "e.g. penicillin allergy"),
          field("meeting_point", "Where we meet if we can't get home"),
        ],
      },
    ],
  },
  {
    id: "child-id-wallet-card",
    title: "Child ID Wallet Card",
    blurb:
      "A pocket-sized card with the details a helper would need if your child is ever lost or hurt.",
    ages: "Ages 3–10",
    layout: "cards",
    cardTitle: "My details",
    countryNumbers: false,
    sections: [
      {
        title: "About my child",
        icon: "heart",
        fields: [
          field("child_name", "Child's name"),
          field("child_dob", "Date of birth"),
          field("child_language", "What my child speaks", "e.g. English, Hindi"),
          field("blood_group", "Blood group"),
        ],
      },
      {
        title: "Who to call",
        icon: "phone",
        fields: [
          field("parent_1", "Parent or carer 1", "Name and number"),
          field("parent_2", "Parent or carer 2", "Name and number"),
          field("other_adult", "Another trusted adult", "Name and number"),
        ],
      },
      {
        title: "Medical",
        icon: "cross",
        fields: [
          field("allergies", "Allergies"),
          field("medical_notes", "Anything a doctor should know"),
        ],
      },
    ],
    cardFields: [
      "child_name",
      "child_dob",
      "blood_group",
      "allergies",
      "parent_1",
      "parent_2",
      "other_adult",
      "medical_notes",
    ],
  },
  {
    id: "babysitter-info-sheet",
    title: "Babysitter Info Sheet",
    blurb:
      "Everything a carer needs for the evening — routines, allergies and who to call, on one page.",
    ages: "All ages",
    layout: "sheet",
    countryNumbers: true,
    sections: [
      {
        title: "Where we are tonight",
        icon: "pin",
        fields: [
          field("parents_out", "Parents' names and numbers"),
          field("where_we_are", "Where we are", "Restaurant name, address"),
          field("home_address", "Home address"),
          field("wifi", "Wi-fi network and password"),
        ],
      },
      {
        title: "The children",
        icon: "heart",
        fields: [
          field("children", "Children's names and ages"),
          field("bedtime", "Bedtime and wind-down routine"),
          field("food_rules", "Food, snacks and anything to avoid"),
          field("allergies", "Allergies or medical notes"),
          field("medicines", "Medicines and doses, if any"),
        ],
      },
      {
        title: "Around the house",
        icon: "home",
        fields: [
          field("pets", "Pets and how to look after them"),
          field("screens", "Screen rules for tonight"),
          field("house_notes", "Anything else about the house"),
        ],
      },
      {
        title: "Call us if…",
        icon: "phone",
        fields: [
          field("call_if", "Please call us straight away if…", "e.g. a fever over 38°C"),
          field("doctor", "Family doctor", "Name and number"),
          field("neighbour", "Trusted neighbour", "Name and number"),
        ],
      },
    ],
  },
  {
    id: "medicine-allergy-card",
    title: "Medicine & Allergy Card",
    blurb: "A card for the school bag, the nursery and the fridge — readable at a glance.",
    ages: "All ages",
    layout: "cards",
    cardTitle: "Medicine & allergies",
    countryNumbers: true,
    sections: [
      {
        title: "Child",
        icon: "heart",
        fields: [field("child_name", "Child's name"), field("child_dob", "Date of birth")],
      },
      {
        title: "Allergies and medicines",
        icon: "cross",
        fields: [
          field("allergies", "Allergies"),
          field("reaction", "What happens, and what to do"),
          field("medicines", "Medicines and doses"),
        ],
      },
      {
        title: "Who to call",
        icon: "phone",
        fields: [
          field("parent_1", "Parent or carer 1", "Name and number"),
          field("doctor", "Family doctor", "Name and number"),
        ],
      },
    ],
    cardFields: [
      "child_name",
      "child_dob",
      "allergies",
      "reaction",
      "medicines",
      "parent_1",
      "doctor",
    ],
  },
  {
    // The pick-up card. `draft` keeps it out of the grid's tool strip until its
    // catalog record is published — the generator itself is complete and, like
    // the others, never sends a value anywhere.
    id: "who-can-pick-me-up-card-family-code-word",
    title: "Who Can Pick Me Up? Card",
    blurb:
      "A wallet card naming the people allowed to collect your child, the number to call, and the family code word a real pick-up person has to know.",
    ages: "Ages 4–10",
    layout: "cards",
    cardTitle: "Who can pick me up",
    draft: true,
    countryNumbers: false,
    sections: [
      {
        title: "People who may collect my child",
        icon: "shield",
        fields: [
          field("school_name", "School and class", "Class 3B, Kendriya Vidyalaya"),
          field("pickup_1", "Name", "Grandmother, Meera Rao"),
          field("pickup_1_phone", "Their phone number", "10-digit number"),
          field("pickup_2", "Second person, if any"),
          field("pickup_2_phone", "Their phone number"),
        ],
      },
      {
        title: "Our family code word",
        icon: "heart",
        fields: [
          field("code_word", "Secret code word", "A word only our family knows"),
          field("code_word_where", "Where we keep it written down", "Inside the kitchen cupboard"),
        ],
      },
      {
        title: "If someone else arrives",
        icon: "phone",
        fields: [
          field("cannot_collect", "People who may not collect my child"),
          field("call_first", "Who to call if you are not sure", "Name and number"),
          field("child_words", "What my child can say", "I need to check with my teacher"),
        ],
      },
    ],
    cardFields: ["pickup_1", "pickup_1_phone", "pickup_2", "pickup_2_phone", "code_word", "call_first"],
  },
];

export function findSafetyFillForm(id) {
  return SAFETY_FILL_FORMS.find((form) => form.id === id) || null;
}

// Two safety printables are filed under a longer slug than the fill-in form they
// share, so the printable page maps one to the other instead of pointing at a
// form id that does not exist. A sheet with no form here simply shows no
// "fill it in" link rather than a dead one.
const SLUG_TO_FORM_ID = {
  "id-wallet-card": "child-id-wallet-card",
  "babysitter-caregiver-info-sheet": "babysitter-info-sheet",
};

export function fillFormForSlug(slug) {
  if (!slug) return null;
  return findSafetyFillForm(slug) || findSafetyFillForm(SLUG_TO_FORM_ID[slug]) || null;
}

export function allFormFields(form) {
  return (form?.sections || []).flatMap((section) => section.fields || []);
}

export function emptyValues(form) {
  return Object.fromEntries(allFormFields(form).map((f) => [f.key, ""]));
}