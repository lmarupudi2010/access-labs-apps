import React from "react";
import useSingleBookPrice from "@/hooks/useSingleBookPrice";

function money(n) {
  return `$${Number(n).toFixed(2)}`;
}

// Buy one title at a time versus the read-along plan. Every figure comes from
// the book records and the plan record — nothing is typed in as a marketing
// number. The single-book price is the lowest one the catalogue actually sells
// a published book at, so it moves with the books themselves.
export default function PlanComparison({ plan }) {
  const monthly = plan?.monthly;
  const yearly = plan?.yearly;
  const digital = money(useSingleBookPrice());
  // The free week is opened by the READFREE7 code, not by a card on file, so the
  // row says exactly that rather than quoting a plan's trial length.
  const trial = "7 days free with READFREE7 (no card)";
  const planName = plan?.name || "Reader";

  const planCost = monthly
    ? `${monthly.label} a month${yearly ? ` or ${yearly.label} a year` : ""}`
    : yearly
      ? `${yearly.label} a year`
      : "";

  const rows = [
    ["Cost", `From ${digital} for one eBook with its read-along. Paperbacks are sold on Amazon.`, planCost],
    ["Read-alongs", "You pay for each title you want.", "Every read-along in the library while you're a member"],
    ["Free books", "Free", "Free for everyone, member or not"],
    ["New books", "Buy each one as it publishes", "Included as they publish"],
    ["Free trial", "—", trial],
    [
      "Cancel",
      "Not applicable",
      "Cancel any time from your account page; access continues to the end of the period you paid for.",
    ],
  ];

  return (
    <section className="mt-16">
      <h2 className="font-display text-2xl font-extrabold text-foreground md:text-3xl">
        Buy single books, or join {planName}
      </h2>
      <p className="mt-2 max-w-2xl text-muted-foreground">
        Anything you buy on its own stays yours for good. The membership is for reading across the
        whole library.
      </p>
      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[520px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-border">
              <th scope="col" className="py-3 pr-4 font-bold text-foreground"></th>
              <th scope="col" className="py-3 pr-4 font-bold text-foreground">Buy single books</th>
              <th scope="col" className="py-3 font-bold text-primary">{planName}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, single, member]) => (
              <tr key={label} className="border-b border-border/70 align-top">
                <th scope="row" className="py-3 pr-4 font-semibold text-foreground">{label}</th>
                <td className="py-3 pr-4 text-muted-foreground">{single}</td>
                <td className="py-3 font-semibold text-foreground">{member}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}