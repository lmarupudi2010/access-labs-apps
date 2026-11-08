import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { PDFDocument, StandardFonts, rgb } from 'npm:pdf-lib@1.17.1';
import { internalError } from '../../shared/internalError.ts';

// Builds the free "This book belongs to…" bookplate as one print-ready PDF with
// two pages: US Letter and A4. It uses only the app's own name and the theme
// colours already in src/index.css — no logo, no illustration, no character and
// no illustrator credit, because none of those exist for this sheet.
//
// The finished file is stored publicly and the matching Printable record is
// created (or refreshed) so the sheet also appears in the printables library.
const SLUG = 'this-book-belongs-to-bookplate';
const BRAND = 'Access Labs Apps';

// Theme tokens from src/index.css.
const CREAM = rgb(0.98, 0.976, 0.961); // --background #FAF9F5
const TEAL = rgb(0.176, 0.416, 0.416); // --primary #2D6A6A
const AMBER = rgb(0.914, 0.635, 0.231); // --accent #E9A23B
const INK = rgb(0.11, 0.169, 0.169); // --foreground

const SIZES = [
  { name: 'US Letter', width: 612, height: 792 },
  { name: 'A4', width: 595.28, height: 841.89 },
];

async function drawPlate(pdf, size) {
  const page = pdf.addPage([size.width, size.height]);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBoldOblique);
  const small = await pdf.embedFont(StandardFonts.HelveticaBold);

  page.drawRectangle({ x: 0, y: 0, width: size.width, height: size.height, color: CREAM });

  const margin = 48;
  page.drawRectangle({
    x: margin,
    y: margin,
    width: size.width - margin * 2,
    height: size.height - margin * 2,
    borderColor: TEAL,
    borderWidth: 2,
  });
  page.drawRectangle({
    x: margin + 10,
    y: margin + 10,
    width: size.width - (margin + 10) * 2,
    height: size.height - (margin + 10) * 2,
    borderColor: TEAL,
    borderWidth: 0.6,
    borderOpacity: 0.45,
  });

  const heading = 'This book belongs to';
  const headingSize = Math.min(34, size.width / 17);
  const headingWidth = bold.widthOfTextAtSize(heading, headingSize);
  const centreY = size.height / 2;
  page.drawText(heading, {
    x: (size.width - headingWidth) / 2,
    y: centreY + headingSize * 0.9,
    size: headingSize,
    font: bold,
    color: TEAL,
  });

  // The amber rule and the name line the child writes on.
  const ruleWidth = Math.min(360, size.width - margin * 4);
  const ruleX = (size.width - ruleWidth) / 2;
  page.drawRectangle({
    x: ruleX,
    y: centreY - headingSize * 0.4,
    width: 54,
    height: 4,
    color: AMBER,
  });
  page.drawLine({
    start: { x: ruleX, y: centreY - headingSize * 1.5 },
    end: { x: ruleX + ruleWidth, y: centreY - headingSize * 1.5 },
    thickness: 1.1,
    color: INK,
    opacity: 0.5,
  });

  const brandSize = 12;
  const brandWidth = small.widthOfTextAtSize(BRAND, brandSize);
  page.drawText(BRAND, {
    x: (size.width - brandWidth) / 2,
    y: margin + 42,
    size: brandSize,
    font: small,
    color: TEAL,
    opacity: 0.85,
  });
}

export default async function (req: Request) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const body = await req.json().catch(() => ({}));

    const pdf = await PDFDocument.create();
    pdf.setTitle('This book belongs to — bookplate');
    pdf.setSubject('Free printable bookplate from Access Labs Apps');
    for (const size of SIZES) await drawPlate(pdf, size);
    const bytes = await pdf.save();

    const { file_url } = await base44.asServiceRole.integrations.Core.UploadPublicFile({
      file: new File([bytes], 'access-labs-bookplate-letter-a4.pdf', { type: 'application/pdf' }),
    });

    const db = base44.asServiceRole;
    const existing = (await db.entities.Printable.filter({ slug: SLUG }).catch(() => [])) || [];
    const fields = {
      title: 'This book belongs to… bookplate',
      slug: SLUG,
      description:
        "A free print-ready bookplate for a child's own books, in US Letter and A4. Write the child's name on the line, cut along the border if you like, and stick it inside the front cover.",
      category: 'Activity Sheets',
      skill: 'activity sheet',
      downloadUrl: file_url,
      ...(body.image_url ? { imageUrl: body.image_url } : {}),
      isPublished: true,
      status: 'published',
    };
    const record = existing[0]
      ? await db.entities.Printable.update(existing[0].id, fields)
      : await db.entities.Printable.create(fields);

    console.log('makeBookplatePdf', { file_url, printableId: record?.id });
    return Response.json({ ok: true, file_url, printableId: record?.id, pages: SIZES.map((s) => s.name) });
  } catch (error) {
    console.error('makeBookplatePdf failed', error);
    return internalError(error, 'makeBookplatePdf');
  }
}