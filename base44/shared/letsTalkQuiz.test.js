import test from "node:test";
import assert from "node:assert/strict";
import * as server from "./letsTalkQuiz.js";
import * as client from "../../src/lib/letsTalkQuiz.js";

const {
  QUIZ_MAX,
  QUIZ_RESPONSE_SCHEMA,
  approvedQuizQuestions,
  buildQuizPrompt,
  chooseQuizQuestions,
  hasLetsTalk,
  letsTalkSourceOf,
  validQuestion,
} = server;

const book = {
  title: "Bunny's Calm Pillow",
  discussionQuestions: ["<p>Why couldn't Bunny sleep?</p>", "How did the pillow help?"],
  thinking_questions: ["How did the pillow help?", "What do you do when you feel worried?"],
  lesson_learned: "Slow breaths help us feel calm.",
  parents_note: "<p>Try the <b>flower breath</b> together at bedtime.</p>",
};

function q(type, text, extra = {}) {
  return {
    question_type: type,
    question_text: text,
    options: ["The moon", "A song", "Her pillow"],
    correct_option: 2,
    explanation: "Bunny hugged her calm pillow.",
    ...extra,
  };
}

test("server and client agree on the quiz size", () => {
  assert.equal(server.QUIZ_MIN, client.QUIZ_MIN);
  assert.equal(server.QUIZ_MAX, client.QUIZ_MAX);
  assert.equal(QUIZ_RESPONSE_SCHEMA.properties.questions.minItems, 3);
  assert.equal(QUIZ_RESPONSE_SCHEMA.properties.questions.maxItems, 5);
});

test("Let's Talk content is read from the book's talk prompts, lesson and parents' note", () => {
  const source = letsTalkSourceOf(book);
  assert.deepEqual(source.prompts, [
    "Why couldn't Bunny sleep?",
    "How did the pillow help?",
    "What do you do when you feel worried?",
  ]);
  assert.equal(source.lesson, "Slow breaths help us feel calm.");
  assert.equal(source.parentsNote, "Try the flower breath together at bedtime.");
  assert.equal(hasLetsTalk(source), true);
  assert.equal(hasLetsTalk(letsTalkSourceOf({ title: "No extras" })), false);
  assert.equal(hasLetsTalk(letsTalkSourceOf({ discussionQuestions: ["", "  "] })), false);
});

test("the drafting prompt carries the Let's Talk prompts and the story text", () => {
  const prompt = buildQuizPrompt(book, letsTalkSourceOf(book), "Bunny could not sleep.");
  assert.match(prompt, /1\. Why couldn't Bunny sleep\?/);
  assert.match(prompt, /What we learn: Slow breaths help us feel calm\./);
  assert.match(prompt, /Story text:\nBunny could not sleep\./);
  assert.match(prompt, /3 to 5/);
  const bare = buildQuizPrompt({ title: "Plain" }, letsTalkSourceOf({}), "Text.");
  assert.match(bare, /no Let's Talk prompts yet/);
});

test("a drafted question is kept only when it is complete", () => {
  const source = letsTalkSourceOf(book);
  assert.ok(validQuestion(q("recall", "What did Bunny hug?"), source));
  assert.equal(validQuestion(q("riddle", "What did Bunny hug?"), source), null);
  assert.equal(validQuestion(q("recall", ""), source), null);
  assert.equal(validQuestion(q("recall", "Hug?", { options: ["A", "B"] }), source), null);
  assert.equal(validQuestion(q("recall", "Hug?", { correct_option: 3 }), source), null);
  assert.equal(validQuestion(q("recall", "Hug?", { correct_option: 1.5 }), source), null);
  assert.equal(validQuestion(q("recall", "Hug?", { explanation: " " }), source), null);
  assert.equal(validQuestion(q("recall", "Hug?", { options: ["Pillow", "pillow", "Moon"] }), source), null);
});

test("a question keeps its source prompt only when the book really has that prompt", () => {
  const source = letsTalkSourceOf(book);
  const real = validQuestion(q("inference", "Why could Bunny not sleep?", { source_prompt: "why couldn't bunny sleep?" }), source);
  assert.equal(real.source_prompt, "Why couldn't Bunny sleep?");
  const invented = validQuestion(q("inference", "Why?", { source_prompt: "Where is the dragon?" }), source);
  assert.equal(invented.source_prompt, "");
});

test("a draft keeps three to five questions, one of each type first", () => {
  const drafted = [
    q("feeling", "How did Bunny feel at the end?"),
    q("recall", "What did Bunny hug?"),
    q("recall", "What was loud?"),
    q("inference", "Why did Bunny breathe slowly?"),
    q("recall", "what did bunny hug?"),
    q("recall", "What colour was the pillow?"),
    q("inference", "Why was the moon bright?"),
  ].map((raw) => validQuestion(raw, letsTalkSourceOf(book)));
  const chosen = chooseQuizQuestions(drafted);
  assert.equal(chosen.length, QUIZ_MAX);
  assert.deepEqual(chosen.slice(0, 3).map((x) => x.question_type), ["recall", "inference", "feeling"]);
  assert.equal(new Set(chosen.map((x) => x.question_text.toLowerCase())).size, chosen.length);
  assert.equal(chooseQuizQuestions([q("recall", "A?"), q("recall", "B?"), q("inference", "C?")]).length, 0);
  assert.equal(chooseQuizQuestions([q("recall", "A?"), null, q("inference", "C?")]).length, 0);
  assert.equal(chooseQuizQuestions([q("recall", "A?"), q("inference", "C?"), q("feeling", "D?")]).length, 3);
});

test("a child is only ever served approved, complete questions, in order, at most five", () => {
  const rows = [
    { id: "d", status: "draft", order: 1, question_text: "Draft?", options: ["a", "b", "c"] },
    { id: "3", status: "approved", order: 3, question_text: "Third?", options: ["a", "b", "c"] },
    { id: "1", status: "approved", order: 1, question_text: "First?", options: ["a", "b", "c"] },
    { id: "x", status: "approved", order: 2, question_text: "", options: ["a", "b", "c"] },
    { id: "y", status: "approved", order: 2, question_text: "No options?", options: [] },
    ...[4, 5, 6, 7].map((n) => ({ id: String(n), status: "approved", order: n, question_text: `Q${n}?`, options: ["a", "b"] })),
  ];
  assert.deepEqual(approvedQuizQuestions(rows).map((row) => row.id), ["1", "3", "4", "5", "6"]);
  assert.deepEqual(approvedQuizQuestions([]), []);
});

test("an admin approves only three to five complete questions; a draft may be partial", () => {
  const good = (n) => ({ question_text: `Q${n}?`, options: ["a", "b", "c"], correct_option: 0, explanation: "Yes." });
  assert.equal(client.reviewProblem([good(1), good(2), good(3)]), "");
  assert.match(client.reviewProblem([good(1), good(2)]), /at least 3/);
  assert.match(client.reviewProblem([1, 2, 3, 4, 5, 6].map(good)), /at most 5/);
  assert.match(client.reviewProblem([good(1), { ...good(2), options: ["a", "", "c"] }, good(3)]), /^Question 2 /);
  assert.match(client.reviewProblem([good(1), good(2), { ...good(3), correct_option: 3 }]), /^Question 3 /);
  assert.match(client.reviewProblem([good(1), good(2), { ...good(3), explanation: "" }]), /^Question 3 /);
  assert.equal(client.draftProblem([good(1)]), "");
  assert.match(client.draftProblem([1, 2, 3, 4, 5, 6].map(good)), /at most 5/);
});

test("the end-of-book quiz prefers approved questions and falls back to the AI quiz", () => {
  const approved = [
    { id: "a1", question_text: "What did Bunny hug?", options: ["Moon", "Pillow", "Song"] },
    { id: "a2", question_text: "", options: ["x", "y"] },
  ];
  const generated = [{ question: "AI question?", options: ["x", "y", "z"], correctIndex: 1 }];

  const preferred = client.quizQuestionsFrom({ approved, generated });
  assert.equal(preferred.source, "approved");
  assert.deepEqual(preferred.questions.map((x) => x.id), ["a1"]);
  assert.equal(preferred.questions[0].correctIndex, null, "the best answer of an approved question stays on the server");

  const fallback = client.quizQuestionsFrom({ approved: [], generated });
  assert.equal(fallback.source, "ai");
  assert.equal(fallback.questions[0].correctIndex, 1);

  assert.equal(client.quizQuestionsFrom({}).source, "none");
  assert.equal(client.quizScore([{ correct: true }, { correct: false }, { correct: null }, { correct: true }]), 2);
});
