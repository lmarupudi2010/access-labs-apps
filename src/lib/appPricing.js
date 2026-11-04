// App subscription pricing. Each App record carries its own rupee price (`price`)
// and US dollar price (`price_usd`), plus the period it is billed for. A visitor
// sees exactly one of them: whole rupees (never paise) in India, dollars
// everywhere else. USD is the default.

function cadence(billingPeriod) {
  if (billingPeriod === "month") return "/month";
  if (billingPeriod === "year") return "/year";
  return "";
}

export function appPriceLabel(app, currency = "USD") {
  if (!app) return "";
  const suffix = cadence(app.billingPeriod);

  if (currency === "INR") {
    const rupees = Number(app.price);
    if (!Number.isFinite(rupees)) return "";
    if (rupees === 0) return "Free";
    return `₹${Math.round(rupees).toLocaleString("en-IN")}${suffix}`;
  }

  const usd = Number(app.price_usd);
  if (!Number.isFinite(usd)) return "";
  if (usd === 0) return "Free";
  if (usd < 0) return "";
  return `$${usd.toFixed(2)}${suffix}`;
}