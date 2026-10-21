import { useMemo } from "react";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import useCountryContext from "@/hooks/useCountryContext";

// Read-Along Club pricing and checkout links for the three billing tiers — monthly,
// semi-annual and yearly. Everything comes from SiteSetting, so the owner can change
// prices and links without a code change. A visitor in India sees the rupee plans with
// their Razorpay links; while those links are not set, the USD plans are shown instead.
const DEFAULTS = {
  monthly: 9.99,
  semiAnnual: 55,
  yearly: 99.99,
  indiaMonthly: 149,
  indiaSemiAnnual: 549,
  indiaYearly: 999,
};

export default function useClubPlans() {
  const { setting, loading } = useSiteSetting();
  const { code } = useCountryContext();

  return useMemo(() => {
    const num = (value, fallback) => (Number.isFinite(value) ? value : fallback);
    const usd = (value, fallback) => `$${num(value, fallback).toFixed(2)}`;
    const inr = (value, fallback) => `₹${num(value, fallback)}`;

    const inIndia = code === "IN";
    const razorpay = {
      monthly: String(setting?.clubRazorpayMonthlyUrl || "").trim(),
      semi: String(setting?.clubRazorpaySemiAnnualUrl || "").trim(),
      yearly: String(setting?.clubRazorpayYearlyUrl || "").trim(),
    };
    const gumroad = {
      monthly: String(setting?.clubGumroadMonthlyUrl || "").trim(),
      semi: String(setting?.clubGumroadSemiAnnualUrl || "").trim(),
      yearly: String(setting?.clubGumroadYearlyUrl || "").trim(),
    };
    // The rupee tiers need both of India's Razorpay links before they replace the USD ones.
    const useIndia = inIndia && !!razorpay.monthly && !!razorpay.yearly;

    const monthlyAmount = usd(setting?.clubMonthlyPrice, DEFAULTS.monthly);
    const monthlyIndia = inr(setting?.clubIndiaMonthlyPrice, DEFAULTS.indiaMonthly);
    const monthly = {
      key: "monthly",
      amount: useIndia ? monthlyIndia : monthlyAmount,
      cadence: "/month",
      short: `${useIndia ? monthlyIndia : monthlyAmount}/mo`,
      url: useIndia ? razorpay.monthly : gumroad.monthly,
      gumroad: !useIndia,
    };

    const semiAmount = usd(setting?.clubSemiAnnualPrice, DEFAULTS.semiAnnual);
    const semiIndia = inr(setting?.clubIndiaSemiAnnualPrice, DEFAULTS.indiaSemiAnnual);
    const semi = {
      key: "semi",
      amount: useIndia ? semiIndia : semiAmount,
      cadence: "/6 months",
      short: `${useIndia ? semiIndia : semiAmount}/6mo`,
      url: useIndia ? razorpay.semi : gumroad.semi,
      gumroad: !useIndia,
      note: "Two payments a year",
    };

    const yearlyAmount = usd(setting?.clubYearlyPrice, DEFAULTS.yearly);
    const yearlyIndia = inr(setting?.clubIndiaYearlyPrice, DEFAULTS.indiaYearly);
    const yearly = {
      key: "yearly",
      amount: useIndia ? yearlyIndia : yearlyAmount,
      cadence: "/year",
      short: `${useIndia ? yearlyIndia : yearlyAmount}/yr`,
      url: useIndia ? razorpay.yearly : gumroad.yearly,
      gumroad: !useIndia,
      note: "Best value",
    };

    return { currency: useIndia ? "INR" : "USD", inIndia: useIndia, monthly, semi, yearly, loading };
  }, [setting, code, loading]);
}