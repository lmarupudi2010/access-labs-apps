import { useState } from "react";
import useCountryContext from "@/hooks/useCountryContext";
import { AMAZON_STORE_KEYS, amazonStoreForCountry, AMAZON_STORES } from "@/lib/bookPricing";

const STORAGE_KEY = "amazon_store_key";

// Which Amazon store the paperback links open: the visitor's own country, or the
// store they deliberately picked under "Change country" (kept in their browser).
export default function useAmazonStore() {
  const { code } = useCountryContext();
  const [override, setOverride] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) || "";
    } catch {
      return "";
    }
  });

  const storeKey = AMAZON_STORE_KEYS.includes(override) ? override : amazonStoreForCountry(code);

  const choose = (key) => {
    if (!AMAZON_STORES[key]) return;
    setOverride(key);
    try {
      localStorage.setItem(STORAGE_KEY, key);
    } catch {
      // A browser that blocks storage still gets the choice for this session.
    }
  };

  return { storeKey, choose };
}