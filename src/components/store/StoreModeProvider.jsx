import React, { createContext, useContext, useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { setStoreBuild } from "@/lib/storeBuild";
import GrownUpGateProvider from "@/components/gate/GrownUpGateProvider";

const StoreContext = createContext(false);

export function useStoreBuild() {
  return useContext(StoreContext);
}

// Reads the admin-only store-build switch once per page load and provides it to
// the app. Off unless the SiteSetting record says otherwise, so the published
// website behaves exactly as it does today.
export default function StoreModeProvider({ children }) {
  const [storeBuild, setFlag] = useState(false);

  useEffect(() => {
    let cancelled = false;
    base44.entities.SiteSetting
      .list()
      .then((rows) => {
        const on = rows?.[0]?.storeBuild === true;
        setStoreBuild(on);
        if (!cancelled) setFlag(on);
      })
      .catch(() => {
        setStoreBuild(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <StoreContext.Provider value={storeBuild}>
      <GrownUpGateProvider enabled={storeBuild}>{children}</GrownUpGateProvider>
    </StoreContext.Provider>
  );
}