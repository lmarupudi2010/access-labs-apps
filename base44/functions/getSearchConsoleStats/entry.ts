import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const API = "https://www.googleapis.com/webmasters/v3";

// Google Search Console reports on a two-to-three day lag, so the window ends
// three days back or the newest days would always read as zero.
const LAG_DAYS = 3;

function isoDate(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    if (user.role !== "admin") return Response.json({ error: "Forbidden" }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const days = [7, 28, 90].includes(Number(body.days)) ? Number(body.days) : 28;

    const { accessToken } = await base44.asServiceRole.connectors.getConnection("google_search_console");
    const authHeaders = { Authorization: `Bearer ${accessToken}` };

    const sitesRes = await fetch(`${API}/sites`, {
      headers: authHeaders,
      signal: AbortSignal.timeout(15000),
    });
    if (!sitesRes.ok) {
      const detail = await sitesRes.text();
      console.error("Search Console sites failed", sitesRes.status, detail);
      return Response.json(
        { error: "Google would not let us read your Search Console properties. Try reconnecting the account." },
        { status: 502 }
      );
    }

    const sitesData = await sitesRes.json();
    const sites = (sitesData.siteEntry || [])
      .filter((s) => s.permissionLevel !== "siteUnverifiedUser")
      .map((s) => ({ siteUrl: s.siteUrl, permissionLevel: s.permissionLevel }));

    if (sites.length === 0) {
      return Response.json({ sites: [], siteUrl: null, totals: null, queries: [], pages: [] });
    }

    const siteUrl = sites.some((s) => s.siteUrl === body.siteUrl) ? body.siteUrl : sites[0].siteUrl;

    const endMs = Date.now() - LAG_DAYS * 86400000;
    const startMs = endMs - (days - 1) * 86400000;
    const range = { startDate: isoDate(startMs), endDate: isoDate(endMs) };

    const query = async (dimensions, rowLimit) => {
      const res = await fetch(`${API}/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ ...range, dimensions, rowLimit, dataState: "final" }),
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) {
        const detail = await res.text();
        console.error("Search Console query failed", dimensions.join(",") || "totals", res.status, detail);
        return [];
      }
      const json = await res.json();
      return json.rows || [];
    };

    const [totalRows, queryRows, pageRows] = await Promise.all([
      query([], 1),
      query(["query"], 25),
      query(["page"], 25),
    ]);

    const t = totalRows[0] || null;

    return Response.json({
      sites,
      siteUrl,
      range,
      totals: t
        ? { clicks: t.clicks || 0, impressions: t.impressions || 0, ctr: t.ctr || 0, position: t.position || 0 }
        : { clicks: 0, impressions: 0, ctr: 0, position: 0 },
      queries: queryRows.map((r) => ({
        key: r.keys[0],
        clicks: r.clicks || 0,
        impressions: r.impressions || 0,
        ctr: r.ctr || 0,
        position: r.position || 0,
      })),
      pages: pageRows.map((r) => ({
        key: r.keys[0],
        clicks: r.clicks || 0,
        impressions: r.impressions || 0,
        ctr: r.ctr || 0,
        position: r.position || 0,
      })),
    });
  } catch (error) {
    console.error("getSearchConsoleStats error", error.message);
    return Response.json({ error: error.message }, { status: 500 });
  }
}