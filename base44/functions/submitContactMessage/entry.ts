// Public, validated contact form endpoint. Replaces the direct client write so
// that email format, required fields, length caps, the honeypot and a per-IP
// rate limit are all enforced server-side.

import { createClientFromRequest } from "npm:@base44/sdk@0.8.52";
import {
  allowRequest,
  cleanBlock,
  cleanLine,
  honeypotTripped,
  normaliseEmail,
} from "../../shared/publicFormGuard.ts";

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const payload = await req.json().catch(() => ({} as any));

    if (!(await allowRequest(base44, req, { prefix: "contact", windowMs: 15 * 60 * 1000, max: 5 }))) {
      return Response.json({ error: "Too many messages sent. Please try again later." }, { status: 429 });
    }
    if (honeypotTripped(payload)) return Response.json({ ok: true, stored: false });

    const name = cleanLine(payload.name, 80);
    const email = normaliseEmail(payload.email);
    const subject = cleanLine(payload.subject, 140);
    const message = cleanBlock(payload.message, 2000);

    if (name.length < 2) return Response.json({ error: "Please enter your name." }, { status: 400 });
    if (!email) return Response.json({ error: "Enter a valid email address." }, { status: 400 });
    if (message.length < 10) {
      return Response.json({ error: "Please add a little more detail to your message." }, { status: 400 });
    }

    await base44.asServiceRole.entities.ContactMessage.create({
      name,
      email,
      subject,
      message,
      isRead: false,
    });

    return Response.json({ ok: true, stored: true });
  } catch (error) {
    return Response.json({ error: (error as Error).message }, { status: 500 });
  }
}