import React, { useCallback, useEffect, useRef, useState } from "react";
import GrownUpGate from "@/components/gate/GrownUpGate";
import { bindGrownUpGate } from "@/lib/grownUpGate";
import { isOutwardHref, isPaymentHref } from "@/lib/storeBuild";

// Holds the one adult check the app can show. Two things use it:
//  · any click that would leave the app (another site, an email client, a
//    dialler) or open the payment route, caught here once so every link in the
//    app is covered — including ones added later;
//  · code that asks directly through requestGrownUp().
// It is only armed for a store build; the ordinary website is untouched.
export default function GrownUpGateProvider({ enabled, children }) {
  const [ask, setAsk] = useState(null);
  const pending = useRef(null);

  const requestGrownUp = useCallback(
    () =>
      new Promise((resolve) => {
        pending.current = resolve;
        setAsk({ open: true });
      }),
    []
  );

  useEffect(() => {
    bindGrownUpGate(requestGrownUp);
    return () => bindGrownUpGate(null);
  }, [requestGrownUp]);

  const settle = (passed) => {
    const resolve = pending.current;
    pending.current = null;
    setAsk(null);
    if (resolve) resolve(passed);
  };

  useEffect(() => {
    if (!enabled) return;

    const onClick = (event) => {
      if (event.defaultPrevented || event.button !== 0) return;
      const target = event.target;
      const anchor = target instanceof Element ? target.closest("a[href]") : null;
      if (!anchor) return;

      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#")) return;
      const outward = isOutwardHref(href);
      const payment = isPaymentHref(href);
      if (!outward && !payment) return;

      event.preventDefault();
      event.stopPropagation();

      // A mail or phone link hands off without a tab of its own.
      const handoff = /^(mailto:|tel:)/i.test(href);
      const tab = outward && !handoff ? window.open("", "_blank") : null;

      requestGrownUp().then((passed) => {
        if (!passed) {
          if (tab) tab.close();
          return;
        }
        if (outward) {
          if (tab) tab.location.replace(anchor.href);
          else window.location.href = anchor.href;
          return;
        }
        window.location.assign(anchor.href);
      });
    };

    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [enabled, requestGrownUp]);

  return (
    <>
      {children}
      <GrownUpGate
        open={!!ask?.open}
        onPass={() => settle(true)}
        onCancel={() => settle(false)}
      />
    </>
  );
}