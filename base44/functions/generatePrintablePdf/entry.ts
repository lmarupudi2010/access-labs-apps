// Renders a printable as a real PDF on the fly, so every seeded printable has
// a working download without shipping a binary asset. Called as a link
// (GET /functions/generatePrintablePdf?id=...), optionally with the grant key
// `k` that submitSubscriber hands out for the email-gated weekly printable.
//
// The weekly printable is refused without a live grant, so the one gated
// download is enforced here rather than in the page. When an admin uploads a
// real PDF to Printable.pdf_file, that file is used instead and this endpoint
// is not involved.

import { createClientFromRequest } from "npm:@base44/sdk@0.8.52";
import { jsPDF } from "npm:jspdf@4.0.0";
import { allowRequest, cleanBlock, cleanLine } from "../../shared/publicFormGuard.ts";
import { hasGrant } from "../../shared/printableGrants.ts";

const PAGE_W = 595;
const PAGE_H = 842;
const MARGIN = 56;
const CONTENT_W = PAGE_W - MARGIN * 2;
const INK = [28, 43, 42];
const TEAL = [45, 106, 106];

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const url = new URL(req.url);
    const body = await req.json().catch(() => ({} as any));
    const id = cleanLine(url.searchParams.get("id") || (body && body.id), 64);
    const grantKey = cleanLine(url.searchParams.get("k") || (body && body.k), 64);

    if (!(await allowRequest(base44, req, { prefix: "printable_pdf", windowMs: 10 * 60 * 1000, max: 30 }))) {
      return Response.json({ error: "Too many requests. Please try again shortly." }, { status: 429 });
    }
    if (!id) return Response.json({ error: "Missing printable." }, { status: 400 });

    const printable = await base44.asServiceRole.entities.Printable.get(id).catch(() => null);
    if (!printable || !printable.isPublished) {
      return Response.json({ error: "Printable not found." }, { status: 404 });
    }
    if (printable.is_weekly_free) {
      const allowed = await hasGrant(base44, id, grantKey);
      if (!allowed) {
        return Response.json(
          { error: "This week's free printable is sent to subscribers. Please join the list to download it." },
          { status: 403 }
        );
      }
    }

    const pdf = buildPdf(printable);
    const bytes = pdf.output("arraybuffer");
    const filename = `${cleanLine(printable.slug, 60) || "printable"}.pdf`;
    return new Response(bytes, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${filename}"`,
        "Cache-Control": "private, max-age=0",
      },
    });
  } catch (error) {
    return Response.json({ error: (error as Error).message }, { status: 500 });
  }
}

function buildPdf(printable: any) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const title = cleanLine(printable.title, 120) || "Free printable";
  const description = cleanBlock(printable.description, 600);
  const meta = [cleanLine(printable.category, 40), cleanLine(printable.ageRange, 30)]
    .filter(Boolean)
    .join("  ·  ");

  doc.setTextColor(INK[0], INK[1], INK[2]);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.text(title, MARGIN, 76, { maxWidth: CONTENT_W });

  let y = 102;
  if (meta) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(TEAL[0], TEAL[1], TEAL[2]);
    doc.text(meta.toUpperCase(), MARGIN, y);
    y += 20;
  }
  if (description) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11.5);
    doc.setTextColor(INK[0], INK[1], INK[2]);
    const lines = doc.splitTextToSize(description, CONTENT_W) as string[];
    doc.text(lines.slice(0, 4), MARGIN, y);
    y += Math.min(lines.length, 4) * 15 + 10;
  }

  doc.setDrawColor(210, 210, 205);
  doc.line(MARGIN, y, PAGE_W - MARGIN, y);
  y += 28;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.text("Name: ______________________________", MARGIN, y);
  doc.text("Date: ______________", PAGE_W - MARGIN - 130, y);
  y += 26;

  const layout = cleanLine(printable.pdf_layout, 20) || "lines";
  if (layout === "contacts") drawContacts(doc, y);
  else if (layout === "boxes") drawBoxes(doc, y, printable);
  else drawLines(doc, y);

  // Footer: imprint line, no tracking, nothing collected.
  doc.setFontSize(9);
  doc.setTextColor(120, 120, 115);
  doc.text("Access Labs Apps · Published by Access Labs Apps · United States and globally", MARGIN, PAGE_H - 44);
  doc.text("No ads · No third-party trackers · We never collect child data", MARGIN, PAGE_H - 30);
  return doc;
}

function drawLines(doc: any, startY: number) {
  doc.setDrawColor(215, 215, 210);
  for (let i = 0; i < 16; i += 1) {
    const y = startY + i * 34;
    if (y > PAGE_H - 90) break;
    doc.line(MARGIN, y, PAGE_W - MARGIN, y);
  }
}

function drawBoxes(doc: any, startY: number, printable: any) {
  const prompts = (Array.isArray(printable.pdf_prompts) && printable.pdf_prompts) || [];
  doc.setDrawColor(TEAL[0], TEAL[1], TEAL[2]);
  for (let i = 0; i < 5; i += 1) {
    const y = startY + i * 108;
    if (y + 96 > PAGE_H - 90) break;
    doc.roundedRect(MARGIN, y, CONTENT_W, 92, 8, 8);
    doc.setTextColor(INK[0], INK[1], INK[2]);
    doc.setFontSize(10);
    const label = cleanLine(prompts[i], 90) || `My safe adult ${i + 1}`;
    doc.text(label, MARGIN + 12, y + 20);
    doc.setDrawColor(215, 215, 210);
    doc.line(MARGIN + 12, y + 52, PAGE_W - MARGIN - 12, y + 52);
    doc.line(MARGIN + 12, y + 78, PAGE_W - MARGIN - 12, y + 78);
    doc.setDrawColor(TEAL[0], TEAL[1], TEAL[2]);
  }
}

function drawContacts(doc: any, startY: number) {
  const headers = ["Name", "Relationship", "Phone"];
  const widths = [CONTENT_W * 0.42, CONTENT_W * 0.26, CONTENT_W * 0.32];
  const rowH = 40;
  doc.setFontSize(10);
  doc.setTextColor(TEAL[0], TEAL[1], TEAL[2]);
  let x = MARGIN;
  headers.forEach((h, i) => {
    doc.text(h.toUpperCase(), x + 6, startY + 16);
    x += widths[i];
  });
  doc.setDrawColor(200, 200, 195);
  for (let r = 0; r < 6; r += 1) {
    const y = startY + r * rowH;
    doc.rect(MARGIN, y, CONTENT_W, rowH);
    let cx = MARGIN + widths[0];
    doc.line(cx, y, cx, y + rowH);
    cx += widths[1];
    doc.line(cx, y, cx, y + rowH);
  }
  doc.setTextColor(120, 120, 115);
  doc.setFontSize(9);
  doc.text(
    "Keep this card where the whole family can find it — fridge, hallway or homework folder.",
    MARGIN,
    startY + 6 * rowH + 26
  );
}