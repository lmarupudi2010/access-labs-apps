// The decodable-book rules for the Learn to Read strand.
//
// A mini-book may only use words a child can actually decode: every letter or
// letter group in the word has to be one the strand has already taught, or the
// word has to be on the tricky-word list for that point in the strand. This
// module is the single place that decides that, so the admin tool and any
// future generator can never disagree about what counts as allowed.

export type PhonicsRules = {
  order: number;
  graphemes: string[];
  trickyWords: string[];
  sounds: string[];
};

type UnitLike = {
  order?: number;
  graphemes?: string[];
  focus_sounds?: string[];
  tricky_words?: string[];
};

// Everything taught up to and including this unit.
export function rulesFromUnits(units: UnitLike[], order: number): PhonicsRules {
  const upto = (units || [])
    .filter((u) => Number(u.order) <= Number(order))
    .sort((a, b) => Number(a.order) - Number(b.order));
  const graphemes = new Set<string>();
  const trickyWords = new Set<string>();
  const sounds = new Set<string>();
  for (const unit of upto) {
    (unit.graphemes || []).forEach((g) => {
      const value = String(g || "").toLowerCase().trim();
      if (value) graphemes.add(value);
    });
    (unit.tricky_words || []).forEach((w) => {
      const value = String(w || "").toLowerCase().trim();
      if (value) trickyWords.add(value);
    });
    (unit.focus_sounds || []).forEach((s) => {
      const value = String(s || "").toLowerCase().trim();
      if (value) sounds.add(value);
    });
  }
  return {
    order: Number(order),
    graphemes: [...graphemes],
    trickyWords: [...trickyWords],
    sounds: [...sounds],
  };
}

export type WordCheck = {
  word: string;
  ok: boolean;
  tricky: boolean;
  untaught: string[];
};

// Longest match first, so "sh" is read as one taught sound and never as an
// untaught "s" plus a stray "h".
export function checkWord(word: string, rules: PhonicsRules): WordCheck {
  const clean = String(word || "")
    .toLowerCase()
    .replace(/[^a-z']/g, "");
  if (!clean) return { word: "", ok: true, tricky: false, untaught: [] };
  if (rules.trickyWords.includes(clean)) {
    return { word: clean, ok: true, tricky: true, untaught: [] };
  }
  const graphemes = [...rules.graphemes].sort((a, b) => b.length - a.length);
  const untaught: string[] = [];
  let index = 0;
  while (index < clean.length) {
    const matched = graphemes.find((g) => g && clean.startsWith(g, index));
    if (matched) {
      index += matched.length;
    } else {
      untaught.push(clean[index]);
      index += 1;
    }
  }
  return { word: clean, ok: untaught.length === 0, tricky: false, untaught: [...new Set(untaught)] };
}

export type TextCheck = {
  words: WordCheck[];
  violations: WordCheck[];
};

export function checkText(text: string, rules: PhonicsRules): TextCheck {
  const seen = new Set<string>();
  const words: WordCheck[] = [];
  for (const raw of String(text || "").split(/\s+/)) {
    const trimmed = raw.replace(/^[^A-Za-z']+|[^A-Za-z']+$/g, "");
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    words.push(checkWord(trimmed, rules));
  }
  return { words, violations: words.filter((w) => !w.ok) };
}