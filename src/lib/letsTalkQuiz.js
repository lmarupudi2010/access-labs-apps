// Client side of the Let's Talk quiz. Server side: base44/shared/letsTalkQuiz.js,
// which drafts the questions; the two share QUIZ_MIN and QUIZ_MAX.

export const QUIZ_MIN = 3;
export const QUIZ_MAX = 5;

const clean = (value) => String(value ?? "").trim();

// What an admin may approve: three to five questions, each complete. Returns the
// sentence to show, or "" when the quiz can be approved.
export function reviewProblem(questions) {
  const list = questions || [];
  if (list.length < QUIZ_MIN) return `A quiz needs at least ${QUIZ_MIN} questions.`;
  if (list.length > QUIZ_MAX) return `A quiz has at most ${QUIZ_MAX} questions.`;
  const incomplete = list.findIndex((question) => {
    const options = question.options || [];
    const correct = Number(question.correct_option);
    return (
      !clean(question.question_text) ||
      options.length < 3 ||
      options.some((option) => !clean(option)) ||
      !clean(question.explanation) ||
      !Number.isInteger(correct) ||
      correct < 0 ||
      correct >= options.length
    );
  });
  if (incomplete >= 0) {
    return `Question ${incomplete + 1} needs a question, three filled-in choices, the best answer and a short explanation.`;
  }
  return "";
}

// A draft is saved as it stands, so it only has to be something an admin can
// come back to: no more than five questions.
export function draftProblem(questions) {
  return (questions || []).length > QUIZ_MAX ? `A quiz has at most ${QUIZ_MAX} questions.` : "";
}

// The questions the end-of-book quiz asks, in one shape for either source.
// Approved questions come from bookCheck and never carry the best answer: it is
// asked for per question once the child has chosen. AI questions come from
// generateBookQuiz with the answer included.
/** @param {{ approved?: any[], generated?: any[] }} [sources] */
export function quizQuestionsFrom({ approved, generated } = {}) {
  const fromApproved = (approved || [])
    .filter((q) => q && q.id && clean(q.question_text) && Array.isArray(q.options) && q.options.length >= 2)
    .slice(0, QUIZ_MAX)
    .map((q) => ({ id: q.id, question: clean(q.question_text), options: q.options, correctIndex: null }));
  if (fromApproved.length > 0) return { source: "approved", questions: fromApproved };

  const fromAi = (generated || [])
    .filter((q) => q && clean(q.question) && Array.isArray(q.options) && q.options.length >= 2)
    .slice(0, QUIZ_MAX)
    .map((q, i) => ({ id: `ai-${i}`, question: clean(q.question), options: q.options, correctIndex: Number(q.correctIndex) }));
  return { source: fromAi.length > 0 ? "ai" : "none", questions: fromAi };
}

export function quizScore(results) {
  return (results || []).filter((result) => result && result.correct === true).length;
}
