// HubSpot contact sync for the newsletter list. Every address that signs up in
// the app is added to the connected HubSpot account as a contact, so updates
// about new books and printables can be sent from the CRM.
//
// An address already in the CRM is left exactly as it is: a reader who is also a
// customer keeps their lifecycle stage, and no duplicate contact is created.
// Nothing here throws — a CRM problem is logged and the signup still succeeds.

const CONTACTS_API = "https://api.hubapi.com/crm/v3/objects/contacts";
const TIMEOUT_MS = 10000;

export async function upsertHubSpotContact(
  base44: any,
  contact: { email: string }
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

    // Already a contact? Then the address is on the list; nothing to change.
    const lookup = await fetch(`${CONTACTS_API}/${encodeURIComponent(email)}?idProperty=email`, {
      headers,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (lookup.ok) {
      const found = await lookup.json();
      if (found?.id) return true;
    } else if (lookup.status !== 404) {
      console.log("hubspot: contact lookup failed", lookup.status, await lookup.text());
      return false;
    }

    const created = await fetch(CONTACTS_API, {
      method: "POST",
      headers,
      body: JSON.stringify({ properties: { email, lifecyclestage: "subscriber" } }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (created.ok) return true;

    const detail = await created.text();
    console.log("hubspot: contact create failed", created.status, detail);

    // A portal that refuses the lifecycle property still gets the address.
    if (created.status === 400) {
      const retry = await fetch(CONTACTS_API, {
        method: "POST",
        headers,
        body: JSON.stringify({ properties: { email } }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (retry.ok) return true;
      console.log("hubspot: contact create retry failed", retry.status, await retry.text());
    }
    return false;
  } catch (error: any) {
    console.log("hubspot: sync failed", error?.message || String(error));
    return false;
  }
}