import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { internalError } from "../../shared/internalError.ts";
import { checkCallerRateLimit } from '../../shared/callerRateLimit.ts';

// OCR fallback for scanned/flattened PDF pages with no text layer. The client
// renders the page to an image (uploaded to public storage) and sends the URL
// here; InvokeLLM (vision) reads the printed story text off the image. Returns
// the extracted text only — no commentary. Used during the import flow.

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    // Absolute per-identity quota, keyed on the authenticated user id — vision
    // OCR is a paid integration, so a scripted caller must not be able to drain
    // credits. Wide enough for a full scanned book import in one sitting.
    if (!(await checkCallerRateLimit(base44, user.id, { prefix: 'ocr', windowMs: 15 * 60 * 1000, max: 80 }))) {
      return Response.json({ error: 'rate_limited' }, { status: 429 });
    }

    const body = await req.json().catch(() => ({})) || {};
    const imageUrl = (body.imageUrl || '').toString();
    if (!imageUrl) return Response.json({ error: 'imageUrl required' }, { status: 400 });

    const llm = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt:
        "This is a single page from a children's picture book. Extract the story text printed on this page exactly as written. " +
        "Return ONLY the story text, with no headings, labels, or commentary. If there is no printed text on the page, return an empty string.",
      file_urls: [imageUrl],
    });

    const text = (typeof llm === 'string' ? llm : (llm && llm.text) || '').trim();
    return Response.json({ text });
  } catch (error) {
    return internalError(error, "ocrStorybookPage");
  }
}