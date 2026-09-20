import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';

const MAX_CHARS = 2000;

// Backend TTS for the Read-Along Companion agent. Generates a soft, friendly
// narration clip for a page's text via the Core GenerateSpeech integration
// (voice "honey" — warm, soft). Returns a public audio URL the agent surfaces
// alongside the page. Authenticated only; input is bounded to limit cost.
// The agent only feeds it page text that came from getBookReaderContent
// (already entitlement-gated), so it never narrates content the member can't
// access.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await req.json().catch(() => ({}));
    const text = body && typeof body.text === 'string' ? body.text.trim() : '';
    if (!text) return Response.json({ error: 'text is required' }, { status: 400 });
    if (text.length > MAX_CHARS) {
      return Response.json({ error: 'text exceeds ' + MAX_CHARS + ' characters' }, { status: 400 });
    }
    const result = await base44.asServiceRole.integrations.Core.GenerateSpeech({
      text,
      voice: 'honey',
    });
    const audioUrl = result && result.url;
    if (!audioUrl) return Response.json({ error: 'TTS generation failed' }, { status: 502 });
    return Response.json({ audioUrl, voice: 'honey', chars: text.length });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}