// The Family Contact List generator: the fields a family fills in, and the two
// print forms built from them — a full fridge sheet and a wallet-size bag card.
// Everything is derived in the browser at print time; nothing here is stored,
// uploaded or sent anywhere.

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

// ── Print forms ────────────────────────────────────────────────────────────
// Both shapes feed buildSafetyPdf (src/lib/safetyFillPdf.js): "sheet" prints a
// full page of label/value rows, "cards" prints cut-out cards.

export function buildContactSheet({ values, contacts }) {
  const rows = contacts.map((contact, index) => ({
    key: `contact_${index + 1}`,
    label: contactLabel(contact) || "Name and number",
  }));
  const familyName = (values.family_name || "").trim();

  return {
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
  };
}

export function buildContactCard({ values, contacts }) {
  const rows = namedContacts(contacts)
    .slice(0, 6)
    .map((contact, index) => ({
      key: `contact_${index + 1}`,
      label: contactLabel(contact) || "Contact",
    }));
  const familyName = (values.family_name || "").trim();

  return {
    id: "family-contact-card",
    title: "Family Emergency Contacts — Bag Card",
    blurb:
      "Fold or cut out and keep in a school bag, a purse or a nappy bag.",
    ages: "All ages",
    layout: "cards",
    countryNumbers: true,
    // The card heading is drawn on one line, so keep it short enough to fit.
    cardTitle: (familyName || "Our family contacts").slice(0, 24),
    sections: [{ title: "People we call", icon: "phone", fields: rows }],
    cardFields: rows.map((row) => row.key),
  };
}