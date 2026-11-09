import React from "react";
import { applySeo } from "@/lib/seo";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import LegalPage from "@/components/legal/LegalPage";

// Only what the site actually does today. No conformance level is claimed.
const sections = [
  {
    heading: "1. Reading with a keyboard",
    paragraphs: [
      "Every page works with a keyboard alone: Tab moves through links and controls, Enter follows them, and focus outlines stay visible throughout.",
      "The read-along reader can be used without a mouse for a whole book. The left and right arrow keys turn one page at a time, Space plays or pauses the narration, and Tab reaches the play, settings and page-turn controls.",
    ],
  },
  {
    heading: "2. Choosing how a page turns",
    paragraphs: [
      "Inside the reader's settings you can choose Swipe, Tap or Buttons. Tap turns the page when you touch the left or right half of it, and Buttons shows a large Previous and Next pair of buttons at the bottom of the screen.",
      "Auto-turn pages moves to the next page by itself when the narration for the current page finishes. Tapping a word always opens the word's meaning instead of turning the page.",
    ],
  },
  {
    heading: "3. Making the words comfortable to read",
    paragraphs: [
      "The Typeface control offers a default serif face, a dyslexia-friendly option set in Lexend (an open-licence font designed to be easier to read), and an Extra large option that simply makes the letters as big as possible.",
      "Text size runs from Small to Extra Large, and Text spacing switches between Normal and Wide, which adds space between letters, between words and between lines.",
      "Background tint offers None, Cream, Blue and Grey. The story text is a dark ink that stays above the AA contrast ratio of 4.5:1 on every tint.",
      "While a page is narrated you can highlight the word being spoken, the whole line it sits in, or nothing at all, and choose between three highlight colours. Each colour is drawn lightly behind the text, so the words themselves keep their contrast.",
    ],
  },
  {
    heading: "4. Captions",
    paragraphs: [
      "Captions are on by default. While a page is being narrated, the sentence being spoken is shown as large text above the controls, so a reader who cannot hear the audio can still follow the story word for word.",
    ],
  },
  {
    heading: "5. Images and motion",
    paragraphs: [
      "Illustrations carry a description of what they show, and decorative shapes are hidden from screen readers. Book covers are described as the cover of that book by its author.",
      "Reduced motion can be switched on inside the reader, and page-turn animations and drifting backgrounds also switch off automatically when your device asks for reduced motion.",
    ],
  },
  {
    heading: "6. Settings that follow your child",
    paragraphs: [
      "Reading settings are saved to the child profile in view, not to the browser, so the same typeface, spacing, tint, highlight and page-turn method is there when that child opens the reader on another device.",
    ],
  },
  {
    heading: "7. Tell us about a barrier",
    paragraphs: [
      "If something on this site stops you or your child from using it, write to contact@accesslabsapps.com with the page and what happened. We will reply within two business days and tell you what we can change.",
    ],
  },
];

export default function Accessibility() {
  React.useEffect(() => {
    applySeo({
      title: "Accessibility",
      description:
        "The reader's typeface, spacing, highlight, tint, caption and page-turning options, keyboard reading, and how to report a barrier.",
      path: "/accessibility",
    });
  }, []);
  const { setting, loading } = useSiteSetting();
  if (loading) return <PageLoader />;
  return (
    <PageShell setting={setting}>
      <LegalPage
        title="Accessibility"
        lastUpdated="November 9, 2026"
        intro="What we have built for accessibility, and how to tell us when something does not work for you."
        sections={sections}
      />
    </PageShell>
  );
}