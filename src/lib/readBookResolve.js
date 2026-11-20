import { base44 } from "@/api/base44Client";
import {
  editionLanguage,
  readSlug,
  stripEditionSuffix,
  unicodeSlug,
  workSlug,
} from "@/lib/readSlug";
import { languageId } from "@/lib/languages";

// One rule for turning a printed address into the book it names, shared by the
// /read/{slug} QR flow and the /listen/{slug} address printed on the interiors.
// Only a published record can be opened from a printed link.
export async function resolveReadBook(slug, search = "") {
  const wanted = readSlug(slug);
  const wantedUnicode = unicodeSlug(slug);
  if (!wanted && !wantedUnicode) return null;

  // A printed code can name an edition three ways: the stored address
  // ("...-telugu"), the edition's own title in its own script
  // ("సానుకూల-ఆలోచన-...") or a language tag (?lang=te). All three open that
  // edition of the story.
  const params = new URLSearchParams(search || "");
  const wantedLanguage =
    languageId(params.get("lang") || params.get("edition") || "") || editionLanguage(slug);

  // Fast path: the stored slug is computed with this same rule.
  const stored = wanted
    ? await base44.entities.Book.filter({ slug: wanted, isPublished: true }, null, 2).catch(
        () => []
      )
    : [];
  let found = (stored || []).find((b) => readSlug(b.slug) === wanted) || null;

  // Safety nets: the stored address or the title in its own script, then the
  // same story without its trailing language word, then an address that is
  // shorter than the stored one — page 12 of both interiors prints the short
  // form ("…/positive-thinking-and-growth" and "…/positive-thinking-and-growth-
  // telugu"), which drops the first words of the title.
  if (!found) {
    const all = await base44.entities.Book.filter({ isPublished: true }, null, 500).catch(
      () => []
    );
    const books = Array.isArray(all) ? all : all.items || [];
    const exact = (value) =>
      (value &&
        books.find(
          (b) =>
            (unicodeSlug(b.slug) && unicodeSlug(b.slug) === value) ||
            unicodeSlug(b.title) === value
        )) ||
      null;
    // The story a shorter address names: one whose own address ends with it, in
    // the language the address asked for (English when it names none).
    const tail = (value) => {
      if (!value) return null;
      const hits = books.filter((b) => {
        const work = workSlug(b);
        return work === value || work.endsWith(`-${value}`);
      });
      return (
        hits.find((b) => (b.language || "en") === (wantedLanguage || "en")) ||
        hits.find((b) => (b.language || "en") === "en") ||
        hits[0] ||
        null
      );
    };
    const base = stripEditionSuffix(wantedUnicode || wanted);
    found = exact(wantedUnicode) || exact(base) || tail(base) || tail(wantedUnicode);
  }

  // A language tag settles which edition of one story is opened.
  if (found && wantedLanguage && (found.language || "en") !== wantedLanguage) {
    const base = workSlug(found);
    const siblings = await base44.entities.Book.filter(
      { language: wantedLanguage, isPublished: true },
      null,
      100
    ).catch(() => []);
    const sibling = (siblings || []).find((b) => workSlug(b) === base) || null;
    if (sibling) found = sibling;
  }

  return found || null;
}