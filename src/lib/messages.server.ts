// Messages the house owes a customer. Each one is written down first, then sent
// if an account is connected. Without one it waits on the desk; nothing is lost.
//   Email:     RESEND_API_KEY, KORE_MAIL_FROM
//   WhatsApp:  WHATSAPP_TOKEN, WHATSAPP_PHONE_ID, WHATSAPP_TEMPLATE (one text field)
import { supabaseAdmin } from "@/integrations/kore-supabase/admin.server";

const db = (): any => supabaseAdmin;

export const emailReady = () => !!process.env.RESEND_API_KEY && !!process.env.KORE_MAIL_FROM;
export const whatsappReady = () => !!process.env.WHATSAPP_TOKEN && !!process.env.WHATSAPP_PHONE_ID && !!process.env.WHATSAPP_TEMPLATE;

type Message = { id: string; channel: "email" | "whatsapp"; recipient: string; subject: string; body: string; attempts: number };

async function deliver(m: Pick<Message, "channel" | "recipient" | "subject" | "body"> & { id?: string; from?: string }) {
  if (m.channel === "email") {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
        ...(m.id ? { "Idempotency-Key": m.id } : {}),
      },
      body: JSON.stringify({ from: m.from ?? process.env.KORE_MAIL_FROM, to: m.recipient, subject: m.subject, text: m.body }),
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) throw new Error(`Email was refused (${r.status}).`);
    return;
  }
  const r = await fetch(`https://graph.facebook.com/v23.0/${process.env.WHATSAPP_PHONE_ID}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: m.recipient.replace(/\D/g, ""),
      type: "template",
      template: {
        name: process.env.WHATSAPP_TEMPLATE,
        language: { code: process.env.WHATSAPP_TEMPLATE_LANGUAGE || "en" },
        components: [{ type: "body", parameters: [{ type: "text", text: m.body.replace(/\s+/g, " ") }] }],
      },
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new Error(`WhatsApp was refused (${r.status}).`);
}

const ready = (channel: string) => (channel === "email" ? emailReady() : whatsappReady());

async function send(m: Message) {
  try {
    await deliver(m);
    await db().from("kore_messages").update({ status: "sent", sent_at: new Date().toISOString(), attempts: m.attempts + 1, error: null }).eq("id", m.id);
    return true;
  } catch (e) {
    await db().from("kore_messages").update({ status: "failed", attempts: m.attempts + 1, error: (e as Error).message }).eq("id", m.id);
    return false;
  }
}

/** Tell a customer something once. `dedupe` stops the same news going twice. */
export async function tell(to: { userId?: string | null; email?: string | null; phone?: string | null }, subject: string, body: string, dedupe: string) {
  const text = `${body}\n\nKORE`;
  const rows = [
    to.email && { channel: "email", recipient: to.email },
    to.phone && { channel: "whatsapp", recipient: to.phone },
  ].filter(Boolean) as { channel: "email" | "whatsapp"; recipient: string }[];
  for (const r of rows) {
    const { data, error } = await db().from("kore_messages")
      .insert({ ...r, user_id: to.userId ?? null, subject, body: text, dedupe: `${r.channel}:${dedupe}` })
      .select("*").maybeSingle();
    if (!error && data && ready(r.channel)) await send(data);
  }
}

/** A sign-in style code goes straight out and is never written down. */
export async function sendCode(phone: string, body: string) {
  await deliver({ channel: "whatsapp", recipient: phone, subject: "", body });
}

// Mail to the house itself needs only a Resend key: until a domain is verified,
// Resend's own sender delivers to the address the Resend account was opened with.
export const houseMailReady = () => !!process.env.RESEND_API_KEY;

export async function tellHouse(subject: string, body: string) {
  if (!houseMailReady()) return;
  const to = process.env.KORE_ALERT_EMAIL || "grey.izilein@gmail.com";
  const from = process.env.KORE_MAIL_FROM || "KORE <onboarding@resend.dev>";
  await deliver({ channel: "email", from, recipient: to, subject: `KORE desk: ${subject}`, body }).catch((e) => console.error("[alert]", e.message));
}

/** Sends everything still waiting, oldest first. */
export async function sendWaiting(limit = 50) {
  const { data } = await db().from("kore_messages").select("*").in("status", ["waiting", "failed"]).lt("attempts", 5).order("created_at").limit(limit);
  let sent = 0;
  for (const m of (data ?? []) as Message[]) if (ready(m.channel) && (await send(m))) sent++;
  return sent;
}
