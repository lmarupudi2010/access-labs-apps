// Turns the business location an admin saves in Admin → Site ("Frisco, Texas
// 75035") into the parts schema.org's PostalAddress expects. Only the town, the
// state, the postal code and the country are produced — a street address is
// never added, because none is stored.
const US_STATES = {
  alabama: "AL", alaska: "AK", arizona: "AZ", arkansas: "AR", california: "CA",
  colorado: "CO", connecticut: "CT", delaware: "DE", florida: "FL", georgia: "GA",
  hawaii: "HI", idaho: "ID", illinois: "IL", indiana: "IN", iowa: "IA",
  kansas: "KS", kentucky: "KY", louisiana: "LA", maine: "ME", maryland: "MD",
  massachusetts: "MA", michigan: "MI", minnesota: "MN", mississippi: "MS",
  missouri: "MO", montana: "MT", nebraska: "NE", nevada: "NV",
  "new hampshire": "NH", "new jersey": "NJ", "new mexico": "NM", "new york": "NY",
  "north carolina": "NC", "north dakota": "ND", ohio: "OH", oklahoma: "OK",
  oregon: "OR", pennsylvania: "PA", "rhode island": "RI", "south carolina": "SC",
  "south dakota": "SD", tennessee: "TN", texas: "TX", utah: "UT", vermont: "VT",
  virginia: "VA", washington: "WA", "west virginia": "WV", wisconsin: "WI",
  wyoming: "WY", "district of columbia": "DC",
};

export function postalAddressFrom(location) {
  const text = String(location || "").trim();
  if (!text) return null;
  const [cityPart = "", ...tail] = text.split(",").map((part) => part.trim());
  const rest = tail.join(", ");
  const postal = (text.match(/\b\d{4,6}\b/) || [""])[0];
  const regionRaw = rest.replace(/\b\d{4,6}\b/, "").replace(/\s+/g, " ").trim();
  const region = US_STATES[regionRaw.toLowerCase()] || regionRaw;
  return {
    "@type": "PostalAddress",
    ...(cityPart ? { addressLocality: cityPart } : {}),
    ...(region ? { addressRegion: region } : {}),
    ...(postal ? { postalCode: postal } : {}),
    addressCountry: "US",
  };
}