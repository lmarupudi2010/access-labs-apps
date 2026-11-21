import React from "react";
import { Image } from "@/components/ui/image";

// The book's front page: its covers, what it is, who wrote it, and who checked
// the medicine. The Telugu edition is published in two parts, so both of its
// covers are shown; in English the single cover is shown.
const TELUGU = {
  title: "సంపూర్ణ ఆరోగ్య మరియు ఫిట్నెస్ గైడ్",
  subtitle: "శాస్త్రీయ పోషణ, కదలిక మరియు సమగ్ర ఆరోగ్యం — శాశ్వత మార్పు కోసం",
  author: "రావు మరుపూడి",
  credits:
    "వైద్య మార్గదర్శకత్వంతో డా. సామ్ ఆర్. మరుపూడి, MD · డా. నీనా మరుపూడి, MD · డా. నందిని మరుపూడి, MD · డా. నీలిమ మరుపూడి, MD",
};

const COVERS = {
  en: [
    {
      url: "https://base44.app/api/apps/6a3249c8a143df5d4a35ec1f/files/mp/public/6a3249c8a143df5d4a35ec1f/f6dd2a857_hf_en_cover.jpg",
      alt: "Complete Health and Fitness Guide — cover",
      label: "",
    },
  ],
  te: [
    {
      url: "https://base44.app/api/apps/6aac5b702d3cebcc19353126/files/mp/public/6aac5b702d3cebcc19353126/977608d6c_hf_te_part1_cover.png",
      alt: "సంపూర్ణ ఆరోగ్య మరియు ఫిట్‌నెస్ గైడ్ — భాగం 1 ముఖచిత్రం",
      label: "భాగం 1 · అధ్యాయాలు 1–10",
    },
    {
      url: "https://base44.app/api/apps/6aac5b702d3cebcc19353126/files/mp/public/6aac5b702d3cebcc19353126/3d2c016d2_hf_te_part2_cover.png",
      alt: "సంపూర్ణ ఆరోగ్య మరియు ఫిట్‌నెస్ గైడ్ — భాగం 2 ముఖచిత్రం",
      label: "భాగం 2 · అధ్యాయాలు 11–17",
    },
  ],
};

export default function GuideHero({ language = "en" }) {
  const te = language === "te";
  const covers = te ? COVERS.te : COVERS.en;
  return (
    <section className="guide-hero">
      <div className="guide-hero-inner">
        <div className="guide-covers">
          {covers.map((cover) => (
            <figure key={cover.url} className="guide-cover">
              <Image
                src={cover.url}
                alt={cover.alt}
                fittingType="fit"
                className="guide-cover-img"
              />
              {cover.label && <figcaption className="guide-cover-label">{cover.label}</figcaption>}
            </figure>
          ))}
        </div>
        <h1 className="guide-hero-title">
          {te ? TELUGU.title : "Complete Health and Fitness Guide"}
        </h1>
        <p className="guide-hero-sub">
          {te
            ? TELUGU.subtitle
            : "Science-Based Nutrition, Movement, and Holistic Wellness for Lasting Transformation"}
        </p>
        <p className="guide-hero-author">{te ? TELUGU.author : "Rao Marupudi"}</p>
        <p className="guide-hero-credits">
          {te
            ? TELUGU.credits
            : "With clinical guidance from Sam R. Marupudi, MD · Neena Marupudi, MD · Nandhini Marupudi, MD · Neelima Marupudi, MD."}
        </p>
      </div>
    </section>
  );
}