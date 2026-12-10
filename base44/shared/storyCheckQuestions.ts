// The three end-of-story questions for one book, written from its own page text:
// one recall, one inference and one about how a character felt. Shared by the
// admin's drafting function (which stores them as drafts for review) and by the
// reading check (which needs questions for a book that has none authored yet).

export const MAX_PAGES = 200;
export const MAX_TEXT_CHARS = 12000;
export const QUESTION_TYPES = ['recall', 'inference', 'feeling'];

const PROMPT = `You are writing a gentle comprehension check for a young child who has just finished the picture book below.

Write exactly three questions, in this order:
1. type "recall" - about something that happens in the story (what a character did, found, or where they went).
2. type "inference" - about why something happened, or what a moment means.
3. type "feeling" - about how a character felt, and why.

Rules:
- Only use what the story actually says. Never invent a character, a place or an event.
- Each question is one short, kind sentence a 4-8 year old can understand when it is read aloud.
- Give 3 or 4 answer choices. Each choice is 1-6 words, child-friendly, and plausible.
- Exactly one choice is the best answer; set correct_option to its zero-based index in the choices array.
- The explanation is ONE friendly sentence naming what happens in the story and why that answer fits. Never say "wrong", "incorrect", "no", or grade the child.
- Do not ask about illustrations the text does not describe.

Return JSON only.`;

const asRows = (result) => (Array.isArray(result) ? result : result?.items || []);

export function cleanText(text) {
  return String(text || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function validQuestion(raw) {
  if (!raw || typeof raw !== 'object') return null;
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
  return {
    question_type: type,
    question_text: text,
    options,
    correct_option: correct,
    explanation,
  };
}

// The book's own words: its pages when it has them, its story text otherwise.
export async function storyTextForBook(base44, bookId) {
  const pages = asRows(
    await base44.asServiceRole.entities.BookPage.filter({ bookId }, 'pageNumber', MAX_PAGES)
  );
  let text = pages
    .map((page) => cleanText(page.pageText || page.readerHtml || ''))
    .filter(Boolean)
    .join('\n')
    .slice(0, MAX_TEXT_CHARS);
  if (text.length >= 60) return text;
  try {
    const book = await base44.asServiceRole.entities.Book.get(bookId);
    text = cleanText(book?.storyText || '').slice(0, MAX_TEXT_CHARS);
  } catch {
    /* no story text to read */
  }
  return text;
}

// Three validated questions, one of each type, or an empty list when the story
// has too little text or the draft came back incomplete.
export async function generateStoryCheckQuestions(base44, book) {
  const bookId = String(book?.id || book?.book_id || '');
  if (!bookId) return [];
  const storyText = await storyTextForBook(base44, bookId);
  if (storyText.length < 60) return [];

  const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
    prompt: `${PROMPT}\n\nBook title: ${book?.title || ''}\n\nStory text:\n${storyText}`,
    response_json_schema: {
      type: 'object',
      properties: {
        questions: {
          type: 'array',
          minItems: 3,
          maxItems: 3,
          items: {
            type: 'object',
            properties: {
              question_type: { type: 'string', enum: QUESTION_TYPES },
              question_text: { type: 'string' },
              options: {
                type: 'array',
                items: { type: 'string' },
                minItems: 3,
                maxItems: 4,
              },
              correct_option: { type: 'number' },
              explanation: { type: 'string' },
            },
            required: ['question_type', 'question_text', 'options', 'correct_option', 'explanation'],
          },
        },
      },
      required: ['questions'],
    },
  });

  const drafted = (result?.questions || []).map(validQuestion).filter(Boolean);
  return QUESTION_TYPES.map((type) => drafted.find((question) => question.question_type === type)).filter(Boolean);
}