// The placement check: three short passages at increasing levels, two
// picture-or-word questions each. Nothing here scores the child, names a test or
// asks them to type anything — the parent sees the result, the child reads.

// Passages sit at levels 3, 6 and 9. Clearing one suggests the level just above
// it (4, 7 or 10), so a child who clears the first passage lands at the top of
// "Early Reader".
export const PASSAGES = [
  {
    id: "red-ball",
    level: 3,
    title: "The Red Ball",
    text:
      "Sam has a big red ball. Sam kicks the ball down the hill. The ball rolls past the cat. The dog runs after it. Sam and the dog play all day.",
    questions: [
      {
        prompt: "Who has the ball?",
        options: [
          { label: "Sam", emoji: "🧒" },
          { label: "The cat", emoji: "🐱" },
        ],
        answer: 0,
      },
      {
        prompt: "What colour is the ball?",
        options: [
          { label: "Green", emoji: "🟢" },
          { label: "Red", emoji: "🔴" },
        ],
        answer: 1,
      },
    ],
  },
  {
    id: "kite",
    level: 6,
    title: "The Kite That Would Not Fly",
    text:
      "Nina carried her new kite to the top of the hill. The wind was quiet, so the kite kept dropping into the grass. She watched the taller trees bend and wondered why they moved while her kite stayed still. Then she remembered what her grandfather had told her: run with the wind behind you. Nina ran until the string pulled tight, and the kite climbed above the rooftops.",
    questions: [
      {
        prompt: "Why did the kite keep falling?",
        options: [
          { label: "It was too heavy", emoji: "🪨" },
          { label: "There was no wind", emoji: "🍃" },
        ],
        answer: 1,
      },
      {
        prompt: "What did Nina remember?",
        options: [
          { label: "To run with the wind", emoji: "🏃" },
          { label: "To go home", emoji: "🏠" },
        ],
        answer: 0,
      },
    ],
  },
  {
    id: "lantern",
    level: 9,
    title: "Keeper of the Lantern",
    text:
      "Every evening, the keeper of the harbour lantern climbed a hundred and twelve steps to trim the flame. Sailors depended on that small, steady light, though most of them never learned his name. One stormy night the wind blew so fiercely that the wick drowned in its own oil, and the keeper had to shield the lantern with his coat while he worked. By dawn the boats had found their way home, and he climbed down as quietly as he had gone up.",
    questions: [
      {
        prompt: "Why do the sailors depend on the lantern?",
        options: [
          { label: "It guides the boats home", emoji: "🏮" },
          { label: "It keeps them warm", emoji: "🔥" },
        ],
        answer: 0,
      },
      {
        prompt: "What went wrong that night?",
        options: [
          { label: "The steps broke", emoji: "🪜" },
          { label: "The flame went out", emoji: "💨" },
        ],
        answer: 1,
      },
    ],
  },
];

// The level a finished check suggests. Only a passage that was cleared counts;
// a stop part-way leaves the child at the level suggested by the last passage
// they cleared.
export function suggestedLevel(passedIndexes) {
  if (!passedIndexes.length) return 1;
  const last = Math.max(...passedIndexes);
  return PASSAGES[last].level + 1;
}