import useCountryContext from "@/hooks/useCountryContext";

// The single currency a visitor sees on prices — the same country choice the
// Family Safety Printables use: ₹ in India, $ everywhere else.
export default function useVisitorCurrency() {
  const { code } = useCountryContext();
  return code === "IN" ? "INR" : "USD";
}