import { createClientFromRequest } from 'npm:@base44/sdk@0.8.63';
import { internalError } from "../../shared/internalError.ts";
import { runBookSearch } from "../../shared/bookSearch.ts";

// The library's search and filters, answered by the server.
//
// The page sends the search term, the chosen filters, the sort order and the
// page it is asking for; this returns that page of cards, the real total behind
// it and the newest matching titles for the shelf above the grid. Published
// books only, and the archived copies are left out, so the count is the one the
// library can really show.
const NO_STORE = { "Cache-Control": "no-store" };

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const result = await runBookSearch(base44, {
      q: typeof body?.q === "string" ? body.q : "",
      filters: body?.filters && typeof body.filters === "object" ? body.filters : {},
      onlyIds: Array.isArray(body?.onlyIds) ? body.onlyIds : null,
      sort: typeof body?.sort === "string" ? body.sort : "newest",
      cursor: Number(body?.cursor) || 0,
      limit: Number(body?.limit) || 24,
    });
    return Response.json(result, { headers: NO_STORE });
  } catch (error) {
    return internalError(error, "searchBooks");
  }
}