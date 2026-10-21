// App subscription pricing. Each App record carries its own rupee price (`price`)
// and US dollar price (`price_usd`), and a visitor sees exactly one of them:
// whole rupees (never paise) in India, dollars everywhere else.

function cadence(billingPeriod) {
  if (billingPeriod === "month") return "/month";
  if (billingPeriod === "year") return "/year";
  return "";
}

export function appPriceLabel(app, currency = "USD") {
  if (!app || app.price == null) return "";
  if (app.price === 0) return "Free";
  const suffix = cadence(app.billingPeriod);

  if (currency === "INR") {
    const rupees = Number(app.price);
    if (!Number.isFinite(rupees)) return "";
    return `₹${Math.round(rupees).toLocaleString("en-IN")}${suffix}`;
  }

  const usd = Number(app.price_usd);
  if (!Number.isFinite(usd) || usd <= 0) return "";
  return `$${usd.toFixed(2)}${suffix}`;
}