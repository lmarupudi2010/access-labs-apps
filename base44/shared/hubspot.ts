// HubSpot contact sync. Every address that signs up in the app, and every
// teacher or school that asks for a quote, is added to the connected HubSpot
// account as a contact, so updates can be sent from the CRM.
//
// A contact that is already in the CRM is never duplicated: the newsletter
// signup leaves it exactly as it is, and an inquiry fills in the name, school
// and country the person has just given us.
// Nothing here throws — a CRM problem is logged and the form still succeeds.

const CONTACTS_API = "https://api.hubapi.com/crm/v3/objects/contacts";
const TIMEOUT_MS = 10000;

export type HubSpotContact = {
  email: string;
  // Extra standard contact properties to write, e.g. firstname, lastname,
  // company, country, lifecyclestage. Empty values are skipped.
  properties?: Record<string, string>;
};

function cleanProperties(input: Record<string, string> | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(input || {})) {
    if (typeof value === "string" && value.trim()) out[key] = value.trim();
  }
  return out;
}

export async function upsertHubSpotContact(
  base44: any,
  contact: HubSpotContact
): Promise<boolean> {
  try {
    const { accessToken } = await base44.asServiceRole.connectors.getConnection("hubspot");
    if (!accessToken) {
      console.log("hubspot: no access token on the connection");
      return false;
    }
    const headers = {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    };
    const email = contact.email;
    const extra = cleanProperties(contact.properties);

    // Already a contact? Fill in what the form just told us, then stop.
    const lookup = await fetch(`${CONTACTS_API}/${encodeURIComponent(email)}?idProperty=email`, {
      headers,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (lookup.ok) {
      const found = await lookup.json();
      if (!found?.id) return true;
      if (!Object.keys(extra).length) return true;

      const patched = await fetch(`${CONTACTS_API}/${found.id}`, {
        method: "PATCH",
        headers,
        body: JSON.stringify({ properties: extra }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (patched.ok) return true;
      console.log("hubspot: contact update failed", lookup.status, await patched.text());
      // The address is on the CRM either way, so this is not a failed sync.
      return true;
    } else if (lookup.status !== 404) {
      console.log("hubspot: contact lookup failed", lookup.status, await lookup.text());
      return false;
    }

    const created = await fetch(CONTACTS_API, {
      method: "POST",
      headers,
      body: JSON.stringify({ properties: { email, lifecyclestage: "subscriber", ...extra } }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (created.ok) return true;

    const detail = await created.text();
    console.log("hubspot: contact create failed", created.status, detail);

    // A portal that refuses one of the properties still gets the address.
    if (created.status === 400) {
      const retry = await fetch(CONTACTS_API, {
        method: "POST",
        headers,
        body: JSON.stringify({ properties: { email, ...extra } }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (retry.ok) return true;
      console.log("hubspot: contact create retry failed", retry.status, await retry.text());

      const minimal = await fetch(CONTACTS_API, {
        method: "POST",
        headers,
        body: JSON.stringify({ properties: { email } }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (minimal.ok) return true;
      console.log("hubspot: contact create retry failed", minimal.status, await minimal.text());
    }
    return false;
  } catch (error: any) {
    console.log("hubspot: sync failed", error?.message || String(error));
    return false;
  }
}