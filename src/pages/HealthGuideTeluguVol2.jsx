import React from "react";
import HealthGuide from "@/pages/HealthGuide";

// The Telugu edition, Volume 2 (chapters 11-17), read on the same single-page reader.
const EDITION = {
  file: "complete-health-fitness-guide-te-vol2.json",
  speechLang: "te-IN",
  path: "/health-guide/telugu-2",
  seoTitle: "సంపూర్ణ ఆరోగ్య మరియు ఫిట్నెస్ గైడ్ — భాగం 2 (తెలుగు)",
  seoDescription: "సంపూర్ణ ఆరోగ్య మరియు ఫిట్నెస్ గైడ్, భాగం 2 (అధ్యాయాలు 11–17), తెలుగులో ఆన్‌లైన్‌లో చదవండి.",
  title: "సంపూర్ణ ఆరోగ్య మరియు ఫిట్నెస్ గైడ్",
  subtitle: "భాగం 2 — రెండింటిలో (అధ్యాయాలు 11–17)",
  author: "రావు మరుపూడి",
  credits:
    "వైద్య మార్గదర్శకత్వంతో డా. సామ్ ఆర్. మరుపూడి, MD · డా. నీనా మరుపూడి, MD · డా. నందిని మరుపూడి, MD · డా. నీలిమ మరుపూడి, MD",
};

export default function HealthGuideTeluguVol2() {
  return <HealthGuide edition={EDITION} />;
}