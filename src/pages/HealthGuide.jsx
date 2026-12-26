import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { applyNoindex, applySeo } from "@/lib/seo";
import GuideHeaderBar from "@/components/healthguide/GuideHeaderBar";
import GuideHero from "@/components/healthguide/GuideHero";
import GuideBlock from "@/components/healthguide/GuideBlock";
import useGuideNarration from "@/hooks/useGuideNarration";
import PageShell from "@/components/layout/PageShell";
import FictionLock from "@/components/books/FictionLock";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import { readFictionUnlock } from "@/lib/restrictedBooks";
import { HEALTH_GUIDE_PATH, TELUGU_HEALTH_SLUG, TELUGU_HEALTH_TITLE } from "@/lib/adultHealthGuide";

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
export default function HealthGuide() {
  const { setting } = useSiteSetting();
  const [adultOk, setAdultOk] = useState(readFictionUnlock);
  // One content file holds the whole book; every block says which language it
  // is written in, and the reader shows one language at a time.
  const [allBlocks, setAllBlocks] = useState(null);
  const [lang, setLang] = useState("te");
  const [size, setSize] = useState(readSize);
  const [progress, setProgress] = useState(0);
  const blockRefs = useRef([]);
  const blocks = useMemo(
    () => (allBlocks || []).filter((block) => (block.lang || "en") === lang),
    [allBlocks, lang]
  );
  const hasTelugu = useMemo(
    () => (allBlocks || []).some((block) => block.lang === "te"),
    [allBlocks]
  );
  // The switch is offered only once the file holds both languages, so it can
  // never lead a reader to an empty page.
  const hasEnglish = useMemo(
    () => (allBlocks || []).some((block) => (block.lang || "en") === "en"),
    [allBlocks]
  );
  const narration = useGuideNarration(blocks, lang === "te" ? "te-IN" : "en-US");

  useEffect(() => {
    applySeo({
      title: `${TELUGU_HEALTH_TITLE} — read online`,
      description:
        "An adult health guide in Telugu by Rao Marupudi, with clinical guidance from Sam R. Marupudi, MD and colleagues.",
      path: HEALTH_GUIDE_PATH,
    });
    return applyNoindex();
  }, []);

  // The book itself: one ordered list of blocks, served as a static file.
  // The file is not opened until a grown-up has passed the adult check.
  useEffect(() => {
    if (!adultOk) return undefined;
    let cancelled = false;
    fetch(`${import.meta.env.BASE_URL}complete-health-fitness-guide.json`)
      .then((response) => {
        if (!response.ok) throw new Error("missing");
        return response.json();
      })
      .then((data) => {
        if (cancelled) return;
        const list = Array.isArray(data) ? data : Array.isArray(data?.blocks) ? data.blocks : [];
        setAllBlocks(list);
        // This reader is the Telugu adult book. Open in Telugu whenever that
        // text is present, even if an English block also exists.
        if (list.some((block) => block.lang === "te")) setLang("te");
      })
      .catch(() => {
        if (cancelled) return;
        setAllBlocks([]);
      });
    return () => {
      cancelled = true;
    };
  }, [adultOk]);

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

  // Switching language stops the voice, so a Telugu page is never read with the
  // English text still going.
  const changeLanguage = useCallback(
    (next) => {
      narration.stop();
      setLang(next);
    },
    [narration]
  );

  if (!adultOk) {
    return (
      <PageShell setting={setting}>
        <FictionLock
          book={{ slug: TELUGU_HEALTH_SLUG, title: TELUGU_HEALTH_TITLE, age_min: 18, ageRange: "Ages 18+" }}
          onUnlock={() => setAdultOk(true)}
        />
      </PageShell>
    );
  }

  return (
    <div className="guide-shell" data-lang={lang}>
      <GuideHeaderBar
        sections={sections}
        onJump={jumpTo}
        onRead={readFromHere}
        narration={narration}
        onSize={changeSize}
        progress={progress}
        lang={lang}
        onLang={changeLanguage}
        showLanguage={hasTelugu && hasEnglish}
      />

      <GuideHero language={lang} />

      <main className="guide-body" style={{ fontSize: `${size}px` }}>
        <p className="guide-disclaimer" role="note">
          {lang === "te"
            ? "ఈ పుస్తకం విద్యా సమాచారం మాత్రమే, వృత్తిపరమైన వైద్య సంరక్షణకు ప్రత్యామ్నాయం కాదు. వైద్య అత్యవసర పరిస్థితిలో 108/112కి కాల్ చేయండి."
            : "This book is educational and is not a substitute for professional medical care. In a medical emergency, call 911."}
        </p>

        {allBlocks === null && <p className="guide-status">Opening the book…</p>}

        {allBlocks !== null && blocks.length === 0 && (
          <p className="guide-status">
            {lang === "te"
              ? "తెలుగు పాఠ్యం ఇంకా చేర్చలేదు. కంటెంట్ ఫైల్‌లో చేర్చిన వెంటనే ప్రతి అధ్యాయం ఇక్కడ కనిపిస్తుంది."
              : "No chapters are in the guide for this language yet. They appear here as soon as the content file holds them."}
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