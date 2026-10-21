import { useMemo } from "react";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import useCountryContext from "@/hooks/useCountryContext";

// Read-Along Club pricing and checkout links. Everything comes from SiteSetting, so the
// owner can change prices and links without a code change. A visitor in India sees the
// rupee plans with their Razorpay links; when those links are not set yet, the USD plans
// are shown instead.
const DEFAULTS = { monthly: 4.99, yearly: 39, indiaMonthly: 149, indiaYearly: 999 };

export default function useClubPlans() {
  const { setting, loading } = useSiteSetting();
  const { code } = useCountryContext();

  return useMemo(() => {
    const num = (value, fallback) => (Number.isFinite(value) ? value : fallback);
    const inIndia = code === "IN";
    const razorpayMonthly = String(setting?.clubRazorpayMonthlyUrl || "").trim();
    const razorpayYearly = String(setting?.clubRazorpayYearlyUrl || "").trim();
    const useIndia = inIndia && !!razorpayMonthly && !!razorpayYearly;

    const monthly = {
      amount: useIndia ? `₹${num(setting?.clubIndiaMonthlyPrice, DEFAULTS.indiaMonthly)}` : `$${num(setting?.clubMonthlyPrice, DEFAULTS.monthly).toFixed(2)}`,
      cadence: "/month",
      short: useIndia ? `₹${num(setting?.clubIndiaMonthlyPrice, DEFAULTS.indiaMonthly)}/mo` : `$${num(setting?.clubMonthlyPrice, DEFAULTS.monthly).toFixed(2)}/mo`,
      url: useIndia ? razorpayMonthly : String(setting?.clubGumroadMonthlyUrl || "").trim(),
      gumroad: !useIndia,
    };
    const yearlyAmount = num(setting?.clubYearlyPrice, DEFAULTS.yearly);
    const yearly = {
      amount: useIndia ? `₹${num(setting?.clubIndiaYearlyPrice, DEFAULTS.indiaYearly)}` : `$${yearlyAmount}`,
      cadence: "/year",
      short: useIndia ? `₹${num(setting?.clubIndiaYearlyPrice, DEFAULTS.indiaYearly)}/yr` : `$${yearlyAmount}/yr`,
      url: useIndia ? razorpayYearly : String(setting?.clubGumroadYearlyUrl || "").trim(),
      gumroad: !useIndia,
      note: "2 months free",
    };

    return { currency: useIndia ? "INR" : "USD", inIndia: useIndia, monthly, yearly, loading };
  }, [setting, code, loading]);
}