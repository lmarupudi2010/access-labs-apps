// Reading-with-children articles shown on the blog beside the published posts.
// Each one links to a book already on the site. These are site pages, not
// invented parent reviews.

export const READING_BLOG_POSTS = [
  {
    id: "static-read-aloud-together",
    slug: "read-aloud-with-your-child",
    title: "Read aloud with your child",
    excerpt: "Sit together, follow the pictures, and let the story do the teaching.",
    category: "Learning",
    publishedDate: "2026-12-25",
    isPublished: true,
    body: `<p>A read-along works best when a grown-up is nearby. Open the story, let the voice read, and pause when your child points at a picture.</p>
<p>Start with a short free story such as <a href="/books/mayas-magic-manners">Maya's Magic Manners</a>. Ask one question after the last page: what did Maya do that was kind?</p>
<p>Keep the session short. Ten minutes of shared reading is enough for ages 3 to 5.</p>`,
  },
  {
    id: "static-first-pages",
    slug: "try-the-first-pages-first",
    title: "Try the first pages first",
    excerpt: "Look inside a book before you buy it, and read the sample together.",
    category: "Parenting",
    publishedDate: "2026-12-25",
    isPublished: true,
    body: `<p>Every book page has a sample. Open the first pages with your child and see whether the pictures and the words hold their attention.</p>
<p><a href="/books/the-clever-little-ant">The Clever Little Ant</a> is one of the three stories anyone can open in full, with the voice, and no account.</p>
<p>If the sample is not ready, the book is not ready to buy. Come back when the pages open.</p>`,
  },
  {
    id: "static-ages-and-shelves",
    slug: "pick-a-shelf-by-age",
    title: "Pick a shelf by age",
    excerpt: "Ages 3–5, 6–8 and 9–12 each have their own shelf in the library.",
    category: "Learning",
    publishedDate: "2026-12-25",
    isPublished: true,
    body: `<p>Use the age links in the Books menu. A child who is five does not need a chapter book meant for nine.</p>
<p>Picture books are on the <a href="/picture-books">Picture Books</a> shelf. Longer stories are under Stories.</p>
<p>When a book is finished, the bookshelf says Read again, and the series page shows the next book.</p>`,
  },
];

export function readingBlogBySlug(slug) {
  const wanted = String(slug || "").trim();
  return READING_BLOG_POSTS.find((post) => post.slug === wanted) || null;
}
