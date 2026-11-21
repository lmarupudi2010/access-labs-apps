import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { applySeo } from "@/lib/seo";
import GuideHeaderBar from "@/components/healthguide/GuideHeaderBar";
import GuideHero from "@/components/healthguide/GuideHero";
import GuideBlock from "@/components/healthguide/GuideBlock";
import useGuideNarration from "@/hooks/useGuideNarration";

const SIZE_KEY = "health-guide:text-size";
const MIN_SIZE = 15;
const MAX_SIZE = 26;

function readSize() {
  const stored = Number(window.localStorage.getItem(SIZE_KEY));
  return Number.isFinite(stored) && stored >= MIN_SIZE && stored <= MAX_SIZE ? stored : 18;
}

// The single-page reader for the Complete Health and Fitness Guide. The book is
// one content file of ordered blocks, rendered as it is written; the reader
// either scrolls it (Read by Myself) or has it read aloud (Read for Me), and the
// same page carries both.
export default function HealthGuide({ edition }) {
  const file = edition?.file || "complete-health-fitness-guide.json";
  const [blocks, setBlocks] = useState(null);
  const [missing, setMissing] = useState(false);
  const [size, setSize] = useState(readSize);
  const [progress, setProgress] = useState(0);
  const blockRefs = useRef([]);
  const narration = useGuideNarration(blocks, edition?.speechLang);

  useEffect(() => {
    applySeo({
      title: edition?.seoTitle || "Complete Health and Fitness Guide — read online",
      description:
        edition?.seoDescription ||
        "Science-based nutrition, movement and holistic wellness for lasting transformation, by Rao Marupudi, with clinical guidance from Sam R. Marupudi, MD and colleagues.",
      path: edition?.path || "/health-guide",
    });
  }, [edition]);

  // The book itself: one ordered list of blocks, served as a static file.
  useEffect(() => {
    let cancelled = false;
    fetch(`${import.meta.env.BASE_URL}${file}`)
      .then((response) => {
        if (!response.ok) throw new Error("missing");
        return response.json();
      })
      .then((data) => {
        if (cancelled) return;
        const list = Array.isArray(data) ? data : Array.isArray(data?.blocks) ? data.blocks : [];
        setBlocks(list);
        setMissing(list.length === 0);
      })
      .catch(() => {
        if (cancelled) return;
        setBlocks([]);
        setMissing(true);
      });
    return () => {
      cancelled = true;
    };
  }, [file]);

  // How far through the book the reader has scrolled.
  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const scrollable = doc.scrollHeight - window.innerHeight;
      setProgress(scrollable > 0 ? Math.min(100, Math.max(0, (window.scrollY / scrollable) * 100)) : 0);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [blocks]);

  useEffect(() => {
    window.localStorage.setItem(SIZE_KEY, String(size));
  }, [size]);

  // Follow the voice: keep the block being read in view.
  useEffect(() => {
    if (narration.activeIndex < 0) return;
    const element = blockRefs.current[narration.activeIndex];
    if (element) element.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [narration.activeIndex]);

  const sections = useMemo(
    () =>
      (blocks || [])
        .map((block, index) =>
          block?.t === "h" && Number(block.lvl) === 1
            ? { index, label: String(block.x || "").trim() }
            : null
        )
        .filter(Boolean),
    [blocks]
  );

  const jumpTo = useCallback((index) => {
    const element = blockRefs.current[index];
    if (element) element.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  // Read to me starts at the first block the reader can see, not at the cover.
  const readFromHere = useCallback(() => {
    const first = blockRefs.current.findIndex(
      (element) => element && element.getBoundingClientRect().bottom > 120
    );
    narration.start(first >= 0 ? first : 0);
  }, [narration]);

  const changeSize = useCallback((delta) => {
    setSize((current) => Math.min(MAX_SIZE, Math.max(MIN_SIZE, current + delta)));
  }, []);

  return (
    <div className="guide-shell">
      <GuideHeaderBar
        sections={sections}
        onJump={jumpTo}
        onRead={readFromHere}
        narration={narration}
        onSize={changeSize}
        progress={progress}
      />

      <GuideHero edition={edition} />

      <main className="guide-body" style={{ fontSize: `${size}px` }}>
        <p className="guide-disclaimer" role="note">
          {edition
            ? "ఈ పుస్తకం విద్యా సమాచారం మాత్రమే, వృత్తిపరమైన వైద్య సంరక్షణకు ప్రత్యామ్నాయం కాదు. వైద్య అత్యవసర పరిస్థితిలో 108/112కి కాల్ చేయండి."
            : "This book is educational and is not a substitute for professional medical care. In a medical emergency, call 911."}
        </p>

        {blocks === null && <p className="guide-status">Opening the book…</p>}

        {missing && (
          <p className="guide-status">
            The book&rsquo;s content file has not been added yet. Once
            <strong> Complete_Health_Fitness_Guide_Reader-Content.json </strong>
            is in place, every chapter appears here.
          </p>
        )}

        {(blocks || []).map((block, index) => (
          <GuideBlock
            key={index}
            block={block}
            index={index}
            active={narration.activeIndex === index}
            innerRef={(element) => {
              blockRefs.current[index] = element;
            }}
            onStartHere={narration.start}
          />
        ))}
      </main>

      <footer className="guide-foot">Access Labs Apps · www.accesslabsapps.com</footer>
    </div>
  );
}