import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";
import { rulesFromUnits, checkText } from "../../shared/phonics.ts";

// Generates, checks and saves decodable mini-books for the Learn to Read strand.
// Nothing a child can see is written here without an admin: a generated book
// arrives as a draft, and only an explicit approve makes it visible.

const PAGE_MIN = 6;
const PAGE_MAX = 10;

function pagesToText(pages) {
  return (pages || [])
    .map((p) => (typeof p === "string" ? p : p && p.text) || "")
    .join(" ")
    .trim();
}

async function loadRules(base44, unitOrder) {
  const units = await base44.entities.PhonicsUnit.list();
  return rulesFromUnits(units, unitOrder);
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "");
    const unitOrder = Number(body.unitOrder);
    if (!unitOrder) return Response.json({ error: "unitOrder is required" }, { status: 400 });

    const rules = await loadRules(base44, unitOrder);

    if (action === "check") {
      const result = checkText(body.text || pagesToText(body.pages), rules);
      return Response.json({ ...result, rules });
    }

    if (user.role !== "admin") return Response.json({ error: "Forbidden" }, { status: 403 });

    if (action === "generate") {
      const theme = String(body.theme || "").slice(0, 120);
      const allowed = rules.graphemes.join(", ") || "(no new spellings — review of everything taught so far)";
      const tricky = rules.trickyWords.join(", ") || "none";
      const prompt = [
        "You are writing a decodable mini-book for a 3 to 7 year old learning to read with phonics.",
        `The child has been taught exactly these spellings: ${allowed}.`,
        `The child also recognises these whole tricky words by sight: ${tricky}.`,
        "Write a very simple story in 6 to 10 pages, one short sentence per page.",
        "STRICT RULE: every word must be built only from the taught spellings, or be one of the listed tricky words.",
        "Do not use names, capitals, contractions, punctuation other than a full stop, or any other word, even small common words like 'the' unless it is listed.",
        "Repeat words freely. Keep each page under 8 words.",
        theme ? `The story should be about: ${theme}.` : "Pick a warm, everyday subject a young child knows.",
        "Return JSON with a title and the pages as an array of sentence strings.",
      ].join("\n");

      const llm = await base44.asServiceRole.integrations.Core.InvokeLLM({
        prompt,
        response_json_schema: {
          type: "object",
          properties: {
            title: { type: "string" },
            pages: { type: "array", items: { type: "string" } },
          },
          required: ["title", "pages"],
        },
      });

      const draft = typeof llm === "string" ? JSON.parse(llm) : llm || {};
      const pages = (draft.pages || []).map((p) => String(p || "").trim()).filter(Boolean);
      const result = checkText(pages.join(" "), rules);
      return Response.json({
        title: String(draft.title || "").trim(),
        pages,
        words: result.words,
        violations: result.violations,
        rules,
        withinPageCount: pages.length >= PAGE_MIN && pages.length <= PAGE_MAX,
      });
    }

    if (action === "save") {
      const title = String(body.title || "").trim().slice(0, 120) || "Untitled mini-book";
      const pages = (body.pages || [])
        .map((p) => String(typeof p === "string" ? p : (p && p.text) || "").trim())
        .filter(Boolean)
        .map((text) => ({ text }));
      if (!pages.length) return Response.json({ error: "The book has no pages" }, { status: 400 });

      const result = checkText(pagesToText(pages), rules);
      const approved = body.approved === true && result.violations.length === 0;

      const lessons = await base44.entities.PhonicsLesson.filter({ unit_order: unitOrder, type: "read" });
      const lesson = lessons && lessons[0];
      if (!lesson) return Response.json({ error: "No reading lesson for this unit" }, { status: 404 });

      const content = {
        title,
        pages,
        words: result.words.map((w) => w.word),
        approved,
        flagged: result.violations.map((w) => ({
          word: w.word,
          reason: `Not taught yet: ${w.untaught.join(", ")}`,
        })),
      };
      const saved = await base44.entities.PhonicsLesson.update(lesson.id, {
        content,
        status: approved ? "approved" : "draft",
        reviewed_at: approved ? new Date().toISOString() : "",
      });
      return Response.json({ lesson: saved, approved, violations: result.violations });
    }

    return Response.json({ error: "Unknown action" }, { status: 400 });
  } catch (error) {
    console.error("phonicsDecodable failed", error);
    return Response.json({ error: error.message }, { status: 500 });
  }
}