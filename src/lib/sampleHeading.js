// The sample strip heading follows what is actually on the page: a cover,
// pictures, or both. A short book must not be described as three pictures.
const WORDS = ["", "one", "two", "three", "four"];

function picturePhrase(count) {
  if (count === 1) return "one picture";
  const word = WORDS[count] || String(count);
  return `${word} pictures`;
}

export function sampleHeading(spreads) {
  const list = Array.isArray(spreads) ? spreads : [];
  const covers = list.filter((spread) => spread?.label === "Cover" || spread?.pageNumber === 0).length;
  const pictures = Math.max(0, list.length - covers);
  if (covers && pictures) return `Cover and ${picturePhrase(pictures)}`;
  if (covers && !pictures) return covers === 1 ? "Cover" : "Sample pages";
  if (pictures === 1) return "One picture";
  if (pictures > 1) return `${picturePhrase(pictures)[0].toUpperCase()}${picturePhrase(pictures).slice(1)}`;
  return "Sample pages";
}
