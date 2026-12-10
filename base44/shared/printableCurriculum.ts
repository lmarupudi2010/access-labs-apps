// Curriculum tags and differentiation packs for printables.
//
// One authority for two things: the grade band a sheet is filed under, and the
// support / core / challenge versions plus answer key produced from that same
// sheet record. The tagging function writes grade_band and standard_ids onto
// each Printable; the pack itself is generated on demand from the record and
// the app's own Standard records, so a sheet never carries stale text.

export const GRADE_BANDS = [
  "Pre-K",
  "Kindergarten",
  "Grade 1",
  "Grade 2",
  "Grade 3",
  "Grade 4",
  "Grade 5",
];

// The lowest age a sheet is written for: its numeric field first, then the
// "Ages 3-8" text it was imported with. Null when the record says nothing.
function lowestAge(printable) {
  const min = printable?.age_min;
  if (min !== null && min !== undefined && min !== "" && Number.isFinite(Number(min))) {
    return Number(min);
  }
  const match = /(\d+)/.exec(String(printable?.ageRange || ""));
  return match ? Number(match[1]) : null;
}

// Pre-K covers ages 3-4, Kindergarten age 5, then one grade per year to Grade 5.
// A guide with no age of its own takes the age of the book it belongs to.
export function gradeBandFor(printable, relatedBook) {
  const stored = String(printable?.grade_band || "").trim();
  if (GRADE_BANDS.includes(stored)) return stored;
  const own = lowestAge(printable);
  const age = own !== null ? own : lowestAge(relatedBook);
  if (age === null) return "";
  if (age <= 4) return "Pre-K";
  if (age === 5) return "Kindergarten";
  if (age >= 10) return "Grade 5";
  return `Grade ${age - 5}`;
}

// The grade a standard is written for. Pre-K sheets are tagged against the
// Kindergarten standards, which are the readiness standards they practise.
export function standardGradeFor(gradeBand) {
  if (!gradeBand || gradeBand === "Pre-K") return "Kindergarten";
  return gradeBand;
}

function gradeToken(gradeBand) {
  const grade = standardGradeFor(gradeBand);
  if (grade === "Kindergarten") return "K";
  const match = /(\d+)/.exec(grade);
  return match ? match[1] : "K";
}

// The skill a sheet practises, falling back to the skill its category implies.
const CATEGORY_SKILL = {
  "coloring pages": "colouring",
  "colouring pages": "colouring",
  worksheets: "activity sheet",
  "activity sheets": "activity sheet",
  "activity packs": "activity sheet",
  checklists: "activity sheet",
  "dietitian advice": "nutrition",
};

export function skillKey(printable) {
  const stored = String(printable?.skill || "").trim().toLowerCase();
  if (stored) return stored;
  return CATEGORY_SKILL[String(printable?.category || "").trim().toLowerCase()] || "";
}

// Which of the app's own standards each skill practises. ELA sheets take a
// Reading Literature anchor for the skill plus RL.x.10 (grade-level reading);
// the social-emotional and safety skills take the CASEL competencies.
const ELA_BY_SKILL = {
  colouring: ["7"],
  vocabulary: ["4", "10"],
  writing: ["4", "10"],
  "activity sheet": ["1", "10"],
};

const CASEL_BY_SKILL = {
  feelings: ["self-awareness", "self-management"],
  "social-emotional learning": ["social awareness", "relationship skills"],
  safety: ["responsible decision-making", "self-management"],
  nutrition: ["responsible decision-making", "self-awareness"],
};

export function pickStandards(printable, standards, gradeBand) {
  const band = gradeBand || gradeBandFor(printable);
  // A sheet with no age anywhere is not placed, so it claims no standard.
  if (!band) return [];
  const skill = skillKey(printable);
  const list = Array.isArray(standards) ? standards : [];
  const found = [];
  const push = (framework, code) => {
    const hit = list.find((standard) => standard.framework === framework && standard.code === code);
    if (hit && !found.some((item) => item.id === hit.id)) found.push(hit);
  };

  const casel = CASEL_BY_SKILL[skill];
  if (casel) {
    casel.forEach((code) => push("casel", code));
    return found;
  }

  const suffixes = ELA_BY_SKILL[skill] || ["10"];
  suffixes.forEach((suffix) => push("ccss-ela", `RL.${gradeToken(band)}.${suffix}`));
  return found;
}

// What the tagging pass writes onto each record.
export function curriculumTags(printable, standards, relatedBook) {
  const gradeBand = gradeBandFor(printable, relatedBook);
  const matched = pickStandards(printable, standards, gradeBand);
  const tags = {
    standard_ids: matched.map((standard) => standard.id),
    curriculum_ready: Boolean(gradeBand && matched.length),
  };
  if (gradeBand) tags.grade_band = gradeBand;
  return tags;
}

// How much the sheet expects at each grade band, in the child's own terms.
const GRADE_LINES = {
  "Pre-K": "An adult reads every instruction aloud; the child answers by pointing, colouring or telling.",
  Kindergarten: "An adult reads the instruction once; the child answers by drawing, pointing or with one word.",
  "Grade 1": "Read the instruction together; the child answers with a word or a short sentence.",
  "Grade 2": "The child reads the instruction and answers in a full sentence.",
  "Grade 3": "The child works independently and answers in two or three sentences.",
  "Grade 4": "The child works independently and uses evidence from the sheet or the story.",
  "Grade 5": "The child works independently and explains the reasoning behind each answer.",
};

const ADULT_CATEGORIES = ["parent guide", "dietitian advice", "planners"];

// The three versions and the key, written for the skill the sheet practises.
const SKILL_COPY = {
  colouring: {
    label: "Colouring",
    support: {
      summary: "Colour one large shape at a time while an adult names the colour and the part of the picture.",
      steps: [
        "Point to the shape to colour next and say its colour before the child starts.",
        "Colour the first shape together, then let the child copy the same strokes.",
        "Talk about the picture: who is in it and what is happening.",
      ],
    },
    core: {
      summary: "Colour the whole picture, choosing colours that match the story or the child's own idea.",
      steps: [
        "Choose the colours before starting and keep them the same across the picture.",
        "Work from the biggest shapes to the smallest details.",
        "Write or dictate one sentence about the finished picture.",
      ],
    },
    challenge: {
      summary: "Colour the picture, add a background of the child's own, then explain the choices.",
      steps: [
        "Add at least three details that are not printed on the sheet.",
        "Use two shades of one colour to show light and shade.",
        "Explain why each colour was chosen for that part of the picture.",
      ],
    },
    key: [
      "Colour stays inside the printed lines for most of the picture.",
      "The same part is coloured the same way throughout, so a character's coat does not change colour halfway.",
      "A child's sentence or dictation names who is in the picture and what they are doing.",
    ],
  },
  vocabulary: {
    label: "Vocabulary",
    support: {
      summary: "Match one new word to its picture while an adult says the word and its meaning.",
      steps: [
        "Say the word, then the meaning, and have the child repeat both.",
        "Cover all but one word at a time.",
        "Let the child point to the picture that matches.",
      ],
    },
    core: {
      summary: "Read each word, match it to its meaning, and use it in a sentence.",
      steps: [
        "Read the word list aloud once before writing anything.",
        "Match every word before writing any sentences.",
        "Use each word in a sentence of the child's own.",
      ],
    },
    challenge: {
      summary: "Use the words in a short piece of writing and add a synonym or definition for each.",
      steps: [
        "Write a paragraph that uses at least four of the words correctly.",
        "Add a synonym or a short definition under each word.",
        "Read the paragraph aloud and check each word still fits.",
      ],
    },
    key: [
      "Each word is matched to the meaning that fits the sheet's picture or sentence.",
      "Sentences use the word correctly in the child's own words, not a copy of the definition.",
      "A secure answer keeps the word's meaning when the sentence changes tense or subject.",
    ],
  },
  writing: {
    label: "Writing",
    support: {
      summary: "Trace one letter or word at a time, with an adult guiding the first stroke.",
      steps: [
        "Trace the first letter with a finger, then with a pencil.",
        "Say the sound or the word before writing it.",
        "Stop after three or four letters and start again fresh.",
      ],
    },
    core: {
      summary: "Trace, then write each letter or word unaided on the line.",
      steps: [
        "Start every letter at the top and follow the printed direction.",
        "Write one line of tracing, then one line without the guide.",
        "Check letter size against the line before moving on.",
      ],
    },
    challenge: {
      summary: "Write the words from memory and build a sentence with each.",
      steps: [
        "Cover the model and write the word from memory.",
        "Write a sentence that uses the word, with a capital letter and a full stop.",
        "Re-read the sentence and correct any letter formation.",
      ],
    },
    key: [
      "Letters start at the top, sit on the line and keep the same size.",
      "Word spacing is one finger space.",
      "A model sentence has a capital letter, a full stop and the target word spelled correctly.",
    ],
  },
  "activity sheet": {
    label: "Activity sheet",
    support: {
      summary: "Do the first item together, then one item at a time with the picture in view.",
      steps: [
        "Read the instruction aloud and point to what to do.",
        "Complete the first item together, talking through it.",
        "Cover the rest of the sheet so only one item shows.",
      ],
    },
    core: {
      summary: "Work through every item in order, then check each answer.",
      steps: [
        "Read every instruction before starting.",
        "Answer in order and leave a blank rather than guessing.",
        "Go back to the blanks and try them again.",
      ],
    },
    challenge: {
      summary: "Finish the sheet, then write one more item of the child's own in the same style.",
      steps: [
        "Complete the sheet without help.",
        "Write a new question or task that matches the sheet's pattern.",
        "Swap with a partner and answer each other's item.",
      ],
    },
    key: [
      "Answers apply the same rule to every item the sheet sets out.",
      "Written answers name the thing asked for rather than repeating the question.",
      "A secure answer can be explained aloud in the child's own words.",
    ],
  },
  feelings: {
    label: "Feelings",
    support: {
      summary: "Name one feeling at a time, using the face or colour on the sheet.",
      steps: [
        "An adult names a feeling and points to the matching face.",
        "The child copies the face and says when they felt it.",
        "Stop at three feelings in one sitting.",
      ],
    },
    core: {
      summary: "Name each feeling and write or draw a time the child felt it.",
      steps: [
        "Name every feeling on the sheet aloud first.",
        "Write or draw one short example for each.",
        "Say what helped, or what could help next time.",
      ],
    },
    challenge: {
      summary: "Explain what three feelings look like, feel like and what helps.",
      steps: [
        "Choose three feelings from the sheet.",
        "For each, write what it looks like, what it feels like in the body, and one thing that helps.",
        "Share one with the group and listen to a different answer.",
      ],
    },
    key: [
      "Feelings are named with a word the child can use again, not only a face.",
      "Each example is a real moment the child can describe.",
      "A secure answer links the feeling to something that helped or could help.",
    ],
  },
  "social-emotional learning": {
    label: "Social and emotional learning",
    support: {
      summary: "Talk through one situation at a time and choose how the people in it might feel.",
      steps: [
        "Read the situation aloud and name the people in it.",
        "Ask how each person feels and why.",
        "Choose one kind thing the child could do.",
      ],
    },
    core: {
      summary: "Read each situation, name the feelings and write what the child would do.",
      steps: [
        "Read every situation before writing.",
        "Name the feeling for each person involved.",
        "Write what the child would do and why.",
      ],
    },
    challenge: {
      summary: "Take one situation and write two different fair endings, then say which is kinder.",
      steps: [
        "Choose one situation from the sheet.",
        "Write two endings in which everyone is treated fairly.",
        "Say which ending is kinder and what makes it so.",
      ],
    },
    key: [
      "Feelings are named for more than one person in the situation.",
      "The chosen action treats the other person fairly and says why.",
      "A secure answer names what the child would say, not only what they would do.",
    ],
  },
  safety: {
    label: "Safety",
    support: {
      summary: "Talk through one safety choice at a time and point to the safe answer.",
      steps: [
        "Read the situation aloud and ask what is safe and what is not.",
        "The child points to or circles the safe choice.",
        "An adult says the rule in one sentence and the child repeats it.",
      ],
    },
    core: {
      summary: "Read each situation, choose the safe action and say why it is safe.",
      steps: [
        "Read every situation before choosing.",
        "Circle the safe action and cross out the unsafe one.",
        "Write one sentence saying why.",
      ],
    },
    challenge: {
      summary: "Write a safety rule for each situation and one way to teach it to a younger child.",
      steps: [
        "Answer every situation.",
        "Write the rule behind each answer in the child's own words.",
        "Write how the child would explain that rule to a younger brother, sister or friend.",
      ],
    },
    key: [
      "The chosen action keeps the child away from the danger and towards a trusted adult.",
      "The reason names the danger, not only the rule.",
      "A secure answer works in a new place, not only the one printed on the sheet.",
    ],
  },
  nutrition: {
    label: "Nutrition",
    support: {
      summary: "Sort one or two foods at a time into every day and sometimes.",
      steps: [
        "Name each food and say when we eat it.",
        "The child places it in one of the two groups.",
        "Add one reason: what the food gives the body.",
      ],
    },
    core: {
      summary: "Sort the foods and write why each belongs in its group.",
      steps: [
        "Sort every food first, then go back and write the reasons.",
        "Use the words on the sheet for the food groups.",
        "Check that each reason names what the food does for the body.",
      ],
    },
    challenge: {
      summary: "Plan a day of meals from the sheet's foods and explain each choice.",
      steps: [
        "Build breakfast, lunch and dinner from the foods on the sheet.",
        "Write one line per meal saying what it gives the body.",
        "Find one food the plan is missing and add it.",
      ],
    },
    key: [
      "Every-day foods are the ones the body needs daily; sometimes foods are treats.",
      "Reasons name what the food gives the body, such as energy, growth or staying well.",
      "A secure plan includes a fruit or vegetable, a protein food and a drink of water.",
    ],
  },
  default: {
    label: "Guide",
    support: {
      summary: "Read one section at a time and choose one action to try this week.",
      steps: [
        "Read the first section aloud and underline anything new.",
        "Choose one action from it that fits this family.",
        "Write the day it will happen on.",
      ],
    },
    core: {
      summary: "Read the guide in full and note the actions that fit this family.",
      steps: [
        "Read every section before choosing anything.",
        "Note the actions that fit, and the ones that do not and why.",
        "Choose two actions to start with.",
      ],
    },
    challenge: {
      summary: "Adapt the guide to this child and write a short plan for the next two weeks.",
      steps: [
        "Choose the sections that matter most for this child.",
        "Write a two-week plan with one action per week.",
        "Note how the family will tell whether it worked.",
      ],
    },
    key: [
      "The notes name the actions the family will actually use.",
      "Each action has a day and a person attached to it.",
      "A secure plan is looked at again after two weeks and changed where it did not work.",
    ],
  },
};

function copyFor(skill) {
  return SKILL_COPY[skill] || SKILL_COPY.default;
}

const TIER_PURPOSE = {
  support: "Smaller steps, read aloud, with a worked example first.",
  core: "The sheet as written, at the grade band it is filed under.",
  challenge: "The same task extended, with reasoning and transfer.",
};

// The complete pack for one sheet: where it sits, which standards it practises,
// the three versions and the answer key, all generated from this record.
export function buildPack(printable, standards, relatedBook) {
  const gradeBand = gradeBandFor(printable, relatedBook);
  const skill = skillKey(printable);
  const category = String(printable?.category || "").trim().toLowerCase();
  const adultFacing = ADULT_CATEGORIES.includes(category);
  const skillCopy = copyFor(skill);
  // A guide written for the grown-up uses the guide copy, whatever skill its
  // sheet practises.
  const copy = adultFacing ? SKILL_COPY.default : skillCopy;
  const matched = pickStandards(printable, standards, gradeBand);
  const title = String(printable?.title || "Printable");
  const coreLine = GRADE_LINES[gradeBand] || GRADE_LINES["Grade 1"];
  const atBand = gradeBand ? ` at ${gradeBand}` : "";
  // How each version opens, in the grown-up's terms or the child's.
  const opener = adultFacing
    ? {
        support: "Read one section at a time and start with the part that matters most this week.",
        core: "Read the guide as written and note what fits this child and what does not.",
        challenge: "Adapt the guide to this child and decide what to change first.",
      }
    : {
        support: "An adult reads every instruction and completes the first item with the child.",
        core: coreLine,
        challenge: "The child works alone, then explains the answer to an adult or a partner.",
      };

  const versions = [
    {
      key: "support",
      label: "Support",
      purpose: TIER_PURPOSE.support,
      summary: copy.support.summary,
      steps: [opener.support, ...copy.support.steps],
    },
    {
      key: "core",
      label: "Core",
      purpose: TIER_PURPOSE.core,
      summary: copy.core.summary,
      steps: [opener.core, ...copy.core.steps],
    },
    {
      key: "challenge",
      label: "Challenge",
      purpose: TIER_PURPOSE.challenge,
      summary: copy.challenge.summary,
      steps: [opener.challenge, ...copy.challenge.steps],
    },
  ];

  return {
    printableId: printable?.id || "",
    slug: printable?.slug || printable?.id || "",
    title,
    gradeBand,
    skill: { slug: skill, label: skillCopy.label },
    category: printable?.category || "",
    adultFacing,
    standards: matched.map((standard) => ({
      id: standard.id,
      code: standard.code,
      grade: standard.grade,
      framework: standard.framework,
      description: standard.description,
    })),
    versions,
    answerKey: {
      label: adultFacing ? "What to look for" : "Answer key",
      note: adultFacing
        ? `What a finished note or plan looks like for ${title}${atBand}.`
        : `Model responses for ${title}${atBand}. Print the sheet once per version; this key names what a secure answer looks like.`,
      items: copy.key,
    },
  };
}