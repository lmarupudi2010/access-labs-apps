// Country-driven templating for Family Safety Printables. A printable's stored
// content (description, parent guide) may embed slots that are filled from the
// visitor's selected Country record at render time, in the browser. Nothing is
// sent anywhere — the slots are resolved from the country context.
//
// Slots:
//   {{COUNTRY}}        country display name
//   {{EMERGENCY}}      general emergency number
//   {{POLICE}}         police number
//   {{FIRE}}           fire number
//   {{AMBULANCE}}      ambulance number
//   {{CHILD_HELPLINE}} national child helpline — if null, the whole line is hidden
//   {{POISON_LINE}}    poison help number — if null, falls back to {{EMERGENCY}}
//   {{LOOK_FIRST}}     "right" or "left" (traffic_side)
//   {{SITE}}           accesslabsapps.com

export const SITE_DOMAIN = "accesslabsapps.com";

// Pull a single emergency number out of the country context's numbers list.
export function numberByCode(ctx, code) {
  const n = (ctx.emergencyNumbers || []).find((x) => x.key === code);
  return n ? n.value : "";
}

// Build the resolved slot map from a useCountryContext value, applying the
// fallback rules (POISON_LINE -> EMERGENCY; CHILD_HELPLINE stays "" when none).
export function resolveSlots(ctx) {
  const emergency = numberByCode(ctx, "emergency_general");
  return {
    COUNTRY: ctx.current?.label || "",
    EMERGENCY: emergency,
    POLICE: numberByCode(ctx, "emergency_police"),
    FIRE: numberByCode(ctx, "emergency_fire"),
    AMBULANCE: numberByCode(ctx, "emergency_ambulance"),
    CHILD_HELPLINE: numberByCode(ctx, "child_helpline"),
    POISON_LINE: numberByCode(ctx, "poison_line") || emergency,
    LOOK_FIRST: ctx.trafficSide === "left" ? "left" : "right",
    SITE: SITE_DOMAIN,
  };
}

// Replace every slot in `text` with its resolved value. When the child helpline
// is empty, any line that contains {{CHILD_HELPLINE}} is removed entirely so
// "null" or a dangling label never reaches the page.
export function fillTemplate(text, slots) {
  if (!text) return text;
  let out = text;
  if (!slots.CHILD_HELPLINE) {
    out = out
      .split("\n")
      .filter((line) => !line.includes("{{CHILD_HELPLINE}}"))
      .join("\n");
  }
  return out
    .replace(/\{\{COUNTRY\}\}/g, slots.COUNTRY || "")
    .replace(/\{\{EMERGENCY\}\}/g, slots.EMERGENCY || "")
    .replace(/\{\{POLICE\}\}/g, slots.POLICE || "")
    .replace(/\{\{FIRE\}\}/g, slots.FIRE || "")
    .replace(/\{\{AMBULANCE\}\}/g, slots.AMBULANCE || "")
    .replace(/\{\{CHILD_HELPLINE\}\}/g, slots.CHILD_HELPLINE || "")
    .replace(/\{\{POISON_LINE\}\}/g, slots.POISON_LINE || "")
    .replace(/\{\{LOOK_FIRST\}\}/g, slots.LOOK_FIRST || "")
    .replace(/\{\{SITE\}\}/g, slots.SITE || "");
}

// The footer that appears on every printable page:
//   {{SITE}} . [title] . Ages X-Y . Numbers for {{COUNTRY}}, check with your local authority.
// `ages` is the sheet's own age label, already formatted from its exact range.
export function buildFooter(title, ages, ctx) {
  const slots = resolveSlots(ctx);
  const agesText = String(ages || "").trim() || "All ages";
  const text = `${SITE_DOMAIN} \u00b7 ${title} \u00b7 ${agesText} \u00b7 Numbers for {{COUNTRY}}, check with your local authority.`;
  return fillTemplate(text, slots);
}