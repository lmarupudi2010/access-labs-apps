import React from "react";

// The book's front page: what it is, who wrote it, and who checked the medicine.
// In Telugu the same cover is shown in Telugu.
const TELUGU = {
  title: "సంపూర్ణ ఆరోగ్య మరియు ఫిట్నెస్ గైడ్",
  subtitle: "శాస్త్రీయ పోషణ, కదలిక మరియు సమగ్ర ఆరోగ్యం — శాశ్వత మార్పు కోసం",
  author: "రావు మరుపూడి",
  credits:
    "వైద్య మార్గదర్శకత్వంతో డా. సామ్ ఆర్. మరుపూడి, MD · డా. నీనా మరుపూడి, MD · డా. నందిని మరుపూడి, MD · డా. నీలిమ మరుపూడి, MD",
};

export default function GuideHero({ language = "en" }) {
  const te = language === "te";
  return (
    <section className="guide-hero">
      <div className="guide-hero-inner">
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