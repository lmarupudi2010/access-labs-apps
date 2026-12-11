// The Let's Talk quiz: 3-5 short multiple-choice questions per book, drafted
// from the book's Let's Talk content (the "Talk about this story" prompts, the
// thinking questions, what we learn and the parents' note) and checked against
// its own story text. Drafts are stored as BookQuestion records and reach a
// child only once an admin approves them. Plain JS so the Deno functions, the
// browser and node:test can all load it.

export const QUIZ_MIN = 3;
export const QUIZ_MAX = 5;
export const QUESTION_TYPES = ["recall", "inference", "feeling"];

const MAX_PROMPTS = 8;

export function cleanText(text) {
  return String(text ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanList(value) {
  return (Array.isArray(value) ? value : [])
    .map((entry) => cleanText(typeof entry === "string" ? entry : entry?.question || entry?.text || ""))
    .filter(Boolean);
}

// The parts of a book's Let's Talk content a quiz can be built on. Repeated
// prompts (thinking questions often copy the discussion questions) appear once.
export function letsTalkSourceOf(book) {
  const seen = new Set();
  const prompts = [...cleanList(book?.discussionQuestions), ...cleanList(book?.thinking_questions)]
    .filter((prompt) => {
      const key = prompt.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, MAX_PROMPTS);
  return {
    prompts,
    lesson: cleanText(book?.lesson_learned).slice(0, 400),
    parentsNote: cleanText(book?.parents_note).slice(0, 800),
  };
}

export function hasLetsTalk(source) {
  return Boolean(source && (source.prompts.length > 0 || source.lesson || source.parentsNote));
}

export function buildQuizPrompt(book, source, storyText) {
  const talk = hasLetsTalk(source)
    ? [
        source.prompts.length ? `Let's Talk prompts:\n${source.prompts.map((p, i) => `${i + 1}. ${p}`).join("\n")}` : "",
        source.lesson ? `What we learn: ${source.lesson}` : "",
        source.parentsNote ? `Note for grown-ups: ${source.parentsNote}` : "",
      ]
        .filter(Boolean)
        .join("\n\n")
    : "This book has no Let's Talk prompts yet, so write the questions from the story text alone.";

  return `You are writing a gentle Let's Talk quiz for a young child who has just finished the picture book below.

Turn the book's Let's Talk prompts into ${QUIZ_MIN} to ${QUIZ_MAX} simple multiple-choice comprehension questions. Each Let's Talk prompt is an open question for a grown-up and child to discuss; rewrite it as a question with one best answer that the story text supports. Use each prompt at most once, and copy the prompt you used into source_prompt (leave source_prompt empty for a question that came from the story alone).

Include at least one question of each type:
- "recall": something that happens in the story (what a character did, found, or where they went).
- "inference": why something happened, or what a moment means (the lesson of the story fits here).
- "feeling": how a character felt, and why.

Rules:
- Only use what the story actually says. Never invent a character, a place or an event.
- Each question is one short, kind sentence a 4-8 year old can understand when it is read aloud.
- Give 3 or 4 answer choices. Each choice is 1-6 words, child-friendly, and plausible.
- Exactly one choice is the best answer; set correct_option to its zero-based index in the choices array.
- The explanation is ONE friendly sentence naming what happens in the story and why that answer fits. Never say "wrong", "incorrect", "no", or grade the child.
- Do not ask about illustrations the text does not describe.

Return JSON only.

Book title: ${cleanText(book?.title)}

${talk}

Story text:
${storyText}`;
}

export const QUIZ_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    questions: {
      type: "array",
      minItems: QUIZ_MIN,
      maxItems: QUIZ_MAX,
      items: {
        type: "object",
        properties: {
          question_type: { type: "string", enum: QUESTION_TYPES },
          question_text: { type: "string" },
          options: { type: "array", items: { type: "string" }, minItems: 3, maxItems: 4 },
          correct_option: { type: "number" },
          explanation: { type: "string" },
          source_prompt: { type: "string" },
        },
        required: ["question_type", "question_text", "options", "correct_option", "explanation"],
      },
    },
  },
  required: ["questions"],
};

// One drafted question in the shape BookQuestion stores, or null when it is not
// usable: unknown type, no text, too few or too many choices, a best answer that
// is not one of the choices, or no explanation.
export function validQuestion(raw, source) {
  if (!raw || typeof raw !== "object") return null;
  const type = QUESTION_TYPES.includes(raw.question_type) ? raw.question_type : null;
  const text = cleanText(raw.question_text).slice(0, 240);
  const options = (Array.isArray(raw.options) ? raw.options : [])
    .map((option) => cleanText(option).slice(0, 120))
    .filter(Boolean);
  const correct = Number(raw.correct_option);
  const explanation = cleanText(raw.explanation).slice(0, 300);
  if (!type || !text || options.length < 3 || options.length > 4) return null;
  if (!Number.isInteger(correct) || correct < 0 || correct >= options.length) return null;
  if (!explanation) return null;
  if (new Set(options.map((option) => option.toLowerCase())).size !== options.length) return null;

  // A source prompt is kept only when it really is one of the book's prompts,
  // so the review screen never shows a prompt the book does not have.
  const claimed = cleanText(raw.source_prompt).toLowerCase();
  const sourcePrompt = claimed
    ? (source?.prompts || []).find((prompt) => prompt.toLowerCase() === claimed) || ""
    : "";

  return {
    question_type: type,
    question_text: text,
    options,
    correct_option: correct,
    explanation,
    source_prompt: sourcePrompt,
  };
}

// The questions to keep from one draft, in the order the child meets them: one
// of each type first (recall, inference, feeling), then the rest as drafted, up
// to five. Repeated questions are dropped. Fewer than three usable questions, or
// a missing type, means the draft is not kept at all.
export function chooseQuizQuestions(drafted) {
  const seen = new Set();
  const unique = (drafted || []).filter(Boolean).filter((question) => {
    const key = question.question_text.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const lead = QUESTION_TYPES.map((type) => unique.find((question) => question.question_type === type));
  if (lead.some((question) => !question)) return [];
  const rest = unique.filter((question) => !lead.includes(question));
  return [...lead, ...rest].slice(0, QUIZ_MAX);
}

// Approved questions as the child's quiz reads them: complete ones only, in
// their stored order, never more than five. Drafts never pass.
export function approvedQuizQuestions(rows) {
  return (rows || [])
    .filter((row) => row && row.status === "approved")
    .filter((row) => cleanText(row.question_text) && Array.isArray(row.options) && row.options.length >= 2)
    .sort((a, b) => Number(a.order) - Number(b.order))
    .slice(0, QUIZ_MAX);
}
