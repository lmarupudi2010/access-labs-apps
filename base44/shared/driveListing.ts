// Drive listing and page-text helpers shared by the publishers and the
// reader-page repairs. One listing call, one way to turn words into the HTML a
// BookPage stores, so every function that builds reader pages builds them the
// same shape.

export async function driveList(auth: any, q: string, fields = 'files(id,name,mimeType,size)') {
  const items: any[] = [];
  let pageToken: string | null = null;
  do {
    const params = new URLSearchParams({
      q,
      fields: `${fields},nextPageToken`,
      pageSize: '1000',
      supportsAllDrives: 'true',
      includeItemsFromAllDrives: 'true',
    });
    if (pageToken) params.set('pageToken', pageToken);
    const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params}`, {
      headers: auth,
      signal: AbortSignal.timeout(30000),
    });
    if (!res.ok) throw new Error(`Drive list failed (${res.status})`);
    const json = await res.json();
    items.push(...(json.files || []));
    pageToken = json.nextPageToken || null;
  } while (pageToken);
  return items;
}

export function escapeHtml(value: string) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// Paragraphs of plain words → the page HTML a BookPage stores: one <p> each.
export function paragraphsToHtml(paragraphs: string[]) {
  return (paragraphs || [])
    .map((para) => String(para || '').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .map((para) => `<p>${escapeHtml(para)}</p>`)
    .join('');
}

// A manuscript block's markdown → page HTML, with its emphasis markers and
// bullet dashes removed and its blank lines kept as paragraph breaks.
export function pageTextFromMarkdown(text: string) {
  const clean = String(text || '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/(^|\s)\*(\S[^*]*?)\*(?=\s|$)/g, '$1$2')
    .replace(/^\s*[-•]\s+/gm, '');
  return paragraphsToHtml(clean.split(/\n\s*\n/));
}