// Teachers Pay Teachers preparation for the Safety Printables.
//
// Every value here is derived from what a record already holds. Nothing is
// estimated: a field the data cannot answer becomes the literal "TO CONFIRM"
// and lands in the record's flag list, so the admin checklist and the CSV can
// never disagree with each other.

// The one fixed age-to-grade map. 4 = PreK, then one grade per year to 13 = 8th.
export const GRADE_BY_AGE: Record<number, string> = {
  4: "PreK",
  5: "K",
  6: "1st",
  7: "2nd",
  8: "3rd",
  9: "4th",
  10: "5th",
  11: "6th",
  12: "7th",
  13: "8th",
};

// Subject for each category that actually exists on a record. A category the
// map does not cover is "TO CONFIRM" instead of a guessed subject.
export const SUBJECT_BY_CATEGORY: Record<string, string> = {
  "Emergency & Contacts": "Life Skills",
  "Safe Adults": "Life Skills",
  "Home & Fire": "Life Skills",
  "Online & Screens": "Life Skills",
  "Outdoors & Road": "Life Skills",
  "Caregiver Info": "Life Skills",
  "Body Safety": "Life Skills",
  "Habit Charts": "Classroom Management",
  "Reading & Play": "Reading",
  "Book Companions": "Reading",
  "Puzzles & Games": "For All Subjects",
  "Seasonal Safety": "Holidays/Seasonal",
  "Celebrations": "Holidays/Seasonal",
  "India Seasonal Safety": "Holidays/Seasonal",
};

export const RESOURCE_TYPES = ["Worksheets", "Printables", "Posters", "Activities", "For Parents"];
export const CONFIRM = "TO CONFIRM";

export const FLAGS = {
  grades: "TO CONFIRM: grade levels",
  previewImages: "TO CONFIRM: preview images",
  price: "TO CONFIRM: price",
  subject: "TO CONFIRM: subject",
  file: "TO CONFIRM: file",
  resourceType: "TO CONFIRM: resource type",
  description: "TO CONFIRM: description",
  previewPdf: "TO CONFIRM: preview PDF not generated",
  thumbnail: "TO CONFIRM: square thumbnail not generated",
};

type Rec = Record<string, any>;

// "3rd - 5th" from the fixed map. Any missing or unmapped age is a confirm.
export function gradeLevels(rec: Rec): string {
  const min = Number(rec?.age_min);
  const max = Number(rec?.age_max);
  const low = GRADE_BY_AGE[min];
  const high = GRADE_BY_AGE[max];
  if (!low || !high) return CONFIRM;
  return low === high ? low : `${low} - ${high}`;
}

export function subjectFor(rec: Rec): string {
  return SUBJECT_BY_CATEGORY[String(rec?.category || "")] || CONFIRM;
}

// Derived from the sheet's own layout and what its text calls itself. The order
// matters: a titled poster stays a poster, a game stays an activity, a form the
// grown-up fills in is for parents, and the remaining full pages are worksheets.
export function resourceTypeFor(rec: Rec): string {
  const format = String(rec?.format || "");
  const words = `${rec?.title || ""} ${rec?.description || ""}`.toLowerCase();

  if (format === "wallet_card" || format === "half_page" || format.startsWith("cards_")) {
    return "Printables";
  }
  if (format !== "full_page") return CONFIRM;
  if (words.includes("poster")) return "Posters";
  if (
    /puzzle|word search|crossword|i spy|spot the|activity pack|bookmark|quiz|maze/.test(words)
  ) {
    return "Activities";
  }
  if (rec?.audience === "parent" || rec?.is_fillable) return "For Parents";
  return "Worksheets";
}

// The real preview assets the record holds. There is one preview image field on
// this entity, so that is what is offered unless it is empty.
export function previewImages(rec: Rec): string[] {
  const list = [rec?.preview_image, ...(Array.isArray(rec?.preview_images) ? rec.preview_images : [])]
    .map((url) => String(url || "").trim())
    .filter(Boolean);
  return Array.from(new Set(list));
}

// Primary sale file: the colour Letter PDF, falling back to the colour A4 file.
export function primaryFile(rec: Rec): string {
  return String(rec?.pdf_letter_colour || rec?.pdf_a4_colour || "").trim();
}

// Which of the four variants this record actually has, in plain words.
export function includedFormats(rec: Rec): string[] {
  const out: string[] = [];
  if (rec?.pdf_letter_colour) out.push("US Letter colour");
  if (rec?.pdf_a4_colour) out.push("A4 colour");
  if (rec?.pdf_letter_bw) out.push("US Letter ink-saver");
  if (rec?.pdf_a4_bw) out.push("A4 ink-saver");
  return out;
}

export function flagsFor(rec: Rec): string[] {
  const flags: string[] = [];
  if (gradeLevels(rec) === CONFIRM) flags.push(FLAGS.grades);
  if (previewImages(rec).length === 0) flags.push(FLAGS.previewImages);
  if (rec?.price_usd === null || rec?.price_usd === undefined || rec?.price_usd === "") {
    flags.push(FLAGS.price);
  }
  if (subjectFor(rec) === CONFIRM) flags.push(FLAGS.subject);
  if (!primaryFile(rec)) flags.push(FLAGS.file);
  if (resourceTypeFor(rec) === CONFIRM) flags.push(FLAGS.resourceType);
  const words = String(rec?.tpt_description || "").trim().split(/\s+/).filter(Boolean).length;
  if (words < 300 || words > 600) flags.push(FLAGS.description);
  if (!rec?.preview_pdf_url) flags.push(FLAGS.previewPdf);
  if (!rec?.thumbnail_square_url) flags.push(FLAGS.thumbnail);
  return flags;
}

function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export const CSV_HEADER = [
  "title",
  "grade_levels",
  "subject",
  "resource_type",
  "tpt_description",
  "price",
  "preview_image_list",
  "file_link",
  "flags",
];

// One row per record, in the column order above. Grades, subject, type, files
// and flags are derived live so the CSV always matches the checklist.
export function csvFor(records: Rec[]): string {
  const rows = records.map((rec) =>
    [
      rec.tpt_title || rec.title || "",
      gradeLevels(rec),
      subjectFor(rec),
      resourceTypeFor(rec),
      rec.tpt_description || "",
      rec.price_usd === null || rec.price_usd === undefined || rec.price_usd === "" ? "" : rec.price_usd,
      previewImages(rec).join(" | "),
      primaryFile(rec),
      flagsFor(rec).join(" | "),
    ]
      .map(csvCell)
      .join(",")
  );
  return [CSV_HEADER.join(","), ...rows].join("\r\n");
}