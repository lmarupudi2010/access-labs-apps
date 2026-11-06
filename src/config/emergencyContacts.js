// The Family Contact List generator: the fields a family fills in, and the two
// print forms built from them — a full fridge sheet and a wallet-size bag card.
// Everything is derived in the browser at print time; nothing here is stored,
// uploaded or sent anywhere.
//
// Both builders return `{ form, printValues }`: the form shape that
// buildSafetyPdf (src/lib/safetyFillPdf.js) draws, and the value map it reads.
// The family's own contacts live in a list, so their numbers are copied into
// printValues under the keys the printed rows use.

export const FAMILY_FIELDS = [
  { key: "family_name", label: "Family name", placeholder: "The Sharma family" },
  { key: "home_address", label: "Home address", placeholder: "Where someone would come" },
  { key: "children", label: "Children's names and ages", placeholder: "Maya (6), Arjun (3)" },
];

export const NOTES_FIELDS = [
  {
    key: "medical_notes",
    label: "Allergies or medical notes",
    placeholder: "e.g. penicillin allergy",
  },
  {
    key: "meeting_point",
    label: "Where we meet if we can't get home",
    placeholder: "The big tree by the front gate",
  },
  {
    key: "other_notes",
    label: "Anything else worth knowing",
    placeholder: "Gate code, pets, school name",
  },
];

// The emergency numbers the sheet carries. Always the same slots, so a family
// can type their own even when the selected country has none listed.
export const EMERGENCY_SLOTS = [
  { key: "emergency_general", label: "Emergency (general)", placeholder: "e.g. 911" },
  { key: "emergency_police", label: "Police", placeholder: "e.g. 911" },
  { key: "emergency_fire", label: "Fire", placeholder: "e.g. 911" },
  { key: "emergency_ambulance", label: "Ambulance", placeholder: "e.g. 911" },
  { key: "child_helpline", label: "Child helpline (optional)", placeholder: "If your country has one" },
  { key: "poison_line", label: "Poison help (optional)", placeholder: "If your country has one" },
];

export const CONTACT_LIMIT = 10;

export function newContacts(count = 3) {
  return Array.from({ length: count }, (_, index) => ({
    id: `contact-${Date.now()}-${index}`,
    name: "",
    relationship: "",
    phone: "",
  }));
}

export function contactLabel(contact) {
  const name = (contact.name || "").trim();
  const relationship = (contact.relationship || "").trim();
  if (name && relationship) return `${name} — ${relationship}`;
  return name || relationship || "";
}

// A contact counts as filled once it has a name, a relationship or a number.
export function namedContacts(contacts) {
  return contacts.filter(
    (contact) => contactLabel(contact) || (contact.phone || "").trim()
  );
}

// Labels sit in a fixed-width column on paper, so keep them from running long.
function shorten(text, max) {
  const value = String(text || "").trim();
  return value.length > max ? value.slice(0, max) : value;
}

// ── Full fridge sheet ──────────────────────────────────────────────────────

export function buildContactSheet({ values, contacts }) {
  const printValues = { ...values };

  const rows = contacts.map((contact, index) => {
    const key = `contact_${index + 1}`;
    printValues[key] = (contact.phone || "").trim();
    return { key, label: shorten(contactLabel(contact), 30) || "Name and number" };
  });

  const familyName = (values.family_name || "").trim();

  return {
    form: {
      id: "family-contact-list",
      title: familyName ? `${familyName} — Emergency Contacts` : "Our Family Emergency Contacts",
      blurb:
        "Everyone we would need to reach in an emergency, and the numbers to call first. Keep a copy on the fridge.",
      ages: "All ages",
      layout: "sheet",
      countryNumbers: true,
      sections: [
        { title: "Our family", icon: "home", fields: FAMILY_FIELDS },
        { title: "People we call", icon: "phone", fields: rows },
        { title: "Good to know", icon: "cross", fields: NOTES_FIELDS },
      ],
    },
    printValues,
  };
}

// ── Wallet-size bag card ───────────────────────────────────────────────────
// Compact rows: the emergency numbers first, then up to three people, each on
// one line with the number flush right. Two identical cards are printed, to
// fold or cut out.

export function buildContactCard({ values, contacts, emergency = [] }) {
  const numbers = emergency.slice(0, 2);
  const people = namedContacts(contacts).slice(0, 3);
  const printValues = {};
  const fields = [];

  numbers.forEach((number, index) => {
    const key = `card_emergency_${index + 1}`;
    printValues[key] = (number.value || "").trim();
    fields.push({ key, label: shorten(number.label, 20) });
  });

  people.forEach((person, index) => {
    const key = `card_contact_${index + 1}`;
    printValues[key] = (person.phone || "").trim();
    fields.push({ key, label: shorten(contactLabel(person), 22) || "Contact" });
  });

  const familyName = (values.family_name || "").trim();

  return {
    form: {
      id: "family-contact-card",
      title: "Family Emergency Contacts — Bag Card",
      blurb: "Fold or cut out and keep in a school bag, a purse or a nappy bag.",
      ages: "All ages",
      layout: "cards",
      cardCompact: true,
      countryNumbers: false,
      cardTitle: (familyName || "Our family contacts").slice(0, 24),
      sections: [{ title: "People we call", icon: "phone", fields }],
      cardFields: fields.map((field) => field.key),
    },
    printValues,
  };
}