import { profile } from "@/content/resume";
import { escapeHtml, validate } from "./validate";

/**
 * Contact form endpoint. Sends via Resend's REST API — no SDK, since this is
 * one POST and the dependency would earn nothing.
 *
 * The only recipient is Drew himself, so no verified sending domain is needed:
 * Resend's free tier permits sending to the account holder's own address. The
 * visitor's address goes in reply_to, so replying reaches them directly.
 */

export async function POST(request: Request) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.error("contact: RESEND_API_KEY is not set");
    return Response.json(
      { error: "Contact is temporarily unavailable. Please try again later." },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Malformed request." }, { status: 400 });
  }

  const v = validate(body);
  // A dropped submission reports success so a bot learns nothing.
  if (v.kind === "drop") return Response.json({ ok: true });
  if (v.kind === "invalid") {
    return Response.json({ error: v.error }, { status: 400 });
  }
  const { name, email, message } = v;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: "drewrecker.com <onboarding@resend.dev>",
      to: [profile.email],
      reply_to: email,
      subject: `Contact form — ${name}`,
      text: `From: ${name} <${email}>\n\n${message}`,
      html:
        `<p><strong>${escapeHtml(name)}</strong> ` +
        `&lt;${escapeHtml(email)}&gt;</p>` +
        `<pre style="white-space:pre-wrap;font-family:inherit">${escapeHtml(message)}</pre>`,
    }),
  });

  if (!res.ok) {
    // Log the provider's reason; never surface it to the client.
    console.error("contact: resend failed", res.status, await res.text());
    return Response.json(
      { error: "Could not send that message. Please try again." },
      { status: 502 },
    );
  }

  return Response.json({ ok: true });
}
