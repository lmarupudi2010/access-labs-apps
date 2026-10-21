import useCountryContext from "@/hooks/useCountryContext";
import { currencyForCountry } from "@/lib/bookPricing";

// The single currency a visitor sees on book prices. It follows the same country
// choice the Family Safety Printables use: ₹ in India, $ everywhere else.
export default function useBookCurrency() {
  const { code } = useCountryContext();
  return currencyForCountry(code);
}