import { createServerFn } from "@tanstack/react-start";
import { aiReady } from "@/lib/concierge-ai.server";
import { requireAdminUser } from "@/lib/desk.server";
import { readKoreId } from "@/lib/kore-id";
import { audit, db, memberOf, must, personOf, tierOf } from "@/lib/members.server";
import { emailReady, houseMailReady, sendWaiting, tell, whatsappReady } from "@/lib/messages.server";
import { passportReady } from "@/lib/passport.server";
import { LIVE_SITE, siteAddress } from "@/lib/site";
import { logEvent, registerOrderPieces, sealNew } from "@/lib/registry.server";

type Token = { token: string };
const plain = (s: string) => s.replace(/[%,()"\\]/g, "").trim();

export const deskHome = createServerFn({ method: "POST" })
  .inputValidator((d: Token) => d)
  .handler(async ({ data }) => {
    await requireAdminUser(data.token);
    const [flags, waiting, rule, review, asks, phones] = await Promise.all([
      db().from("kore_flags").select("*, member_pieces(serial), orders(receipt_no)").eq("status", "open").order("severity").order("last_at", { ascending: false }).limit(200),
      db().from("kore_messages").select("id", { count: "exact", head: true }).in("status", ["waiting", "failed"]),
      db().from("site_settings").select("value").eq("key", "releases").maybeSingle(),
      db().from("orders").select("id, receipt_no, total_amount, currency, customer_email, payment_ref, status, registry_status, registry_note, items, created_at").or("status.eq.review,registry_status.in.(no_edition,partial,error)").order("created_at", { ascending: false }).limit(100),
      db().from("piece_requests").select("*").in("status", ["requested", "invited"]).order("created_at").limit(200),
      db().from("kore_members").select("user_id, kore_id, phone").not("phone", "is", null).is("phone_confirmed_at", null).gt("phone_code_expires_at", new Date().toISOString()).limit(200),
    ]);
    const unconfirmed = [];
    if (!whatsappReady()) for (const m of phones.data ?? []) unconfirmed.push({ userId: m.user_id as string, koreId: m.kore_id as string, phone: m.phone as string, who: (await personOf(m.user_id)).name });
    if (flags.error) throw new Error(flags.error.message);
    const requests = [];
    for (const r of asks.data ?? []) requests.push({ ...r, who: (await personOf(r.user_id)).name, koreId: (await memberOf(r.user_id)).kore_id, tier: await tierOf(r.user_id) });
    return {
      flags: (flags.data ?? []) as any[],
      phones: unconfirmed,
      waiting: waiting.count ?? 0,
      invite: rule.data?.value?.mode === "invite",
      orders: (review.data ?? []) as any[],
      requests: requests as any[],
      setup: [
        { name: "Passport secret", ok: passportReady(), help: "KORE_PASSPORT_SECRET: at least 32 random characters. Never change it once labels are printed." },
        { name: "Site address", ok: siteAddress(process.env.VITE_PUBLIC_SITE_URL, "") !== "", help: `VITE_PUBLIC_SITE_URL: set it to ${LIVE_SITE}. It is missing or still names an old address.` },
        { name: "Payments", ok: !!process.env.PAYSTACK_SECRET_KEY, help: "PAYSTACK_SECRET_KEY." },
        { name: "Email to you", ok: houseMailReady(), help: "RESEND_API_KEY, from a Resend account opened with your own email. It mails you a link for each phone to confirm." },
        { name: "Email to customers", ok: emailReady(), help: "RESEND_API_KEY and KORE_MAIL_FROM. Until then messages wait below for you to send." },
        { name: "WhatsApp sending", ok: whatsappReady(), help: "WHATSAPP_TOKEN, WHATSAPP_PHONE_ID and WHATSAPP_TEMPLATE. Until then you confirm phones by hand." },
        { name: "Google AI", ok: aiReady(), help: "Off until KORE_AI_ENABLED is true and GOOGLE_AI_API_KEY is set. The concierge works without it." },
      ],
    };
  });

export const deskCloseFlag = createServerFn({ method: "POST" })
  .inputValidator((d: Token & { id: string }) => d)
  .handler(async ({ data }) => {
    const admin = await requireAdminUser(data.token);
    must(await db().from("kore_flags").update({ status: "closed", closed_by: admin.email }).eq("id", data.id));
    await audit(`admin:${admin.email}`, "alert.closed", data.id);
    return { ok: true };
  });

/** Who bought what: by name, email, phone, KORE ID, username, piece number, receipt or payment reference. */
export const deskSearch = createServerFn({ method: "POST" })
  .inputValidator((d: Token & { q: string }) => d)
  .handler(async ({ data }) => {
    await requireAdminUser(data.token);
    const q = plain(data.q);
    if (q.length < 2) return { people: [], orders: [] };
    const ids = new Set<string>();
    const koreId = readKoreId(q);
    const phone = q.replace(/\D/g, "").replace(/^0/, "");
    const no = /^#?0*\d{1,9}$/.test(q) ? Number(q.replace(/\D/g, "")) : null;
    const [members, names, orders, pieces, mail] = await Promise.all([
      db().from("kore_members").select("user_id").or([koreId && `kore_id.eq.${koreId}`, `username.ilike.%${q.replace(/^@/, "")}%`, phone.length > 5 && `phone.ilike.%${phone}%`].filter(Boolean).join(",")).limit(20),
      db().from("profiles").select("id").ilike("full_name", `%${q}%`).limit(20),
      db().from("orders").select("id, user_id, receipt_no, customer_email, total_amount, currency, status, items, created_at, address_json, member_pieces(serial)")
        .or([`customer_email.ilike.%${q}%`, `payment_ref.eq.${q}`, `address_json->>full_name.ilike.%${q}%`, no && `receipt_no.eq.${no}`].filter(Boolean).join(",")).order("created_at", { ascending: false }).limit(30),
      db().from("member_pieces").select("user_id, order_id, serial").ilike("serial", `%${q}%`).not("user_id", "is", null).limit(20),
      q.includes("@") ? db().rpc("kore_user_by_email", { p_email: q }) : Promise.resolve({ data: null }),
    ]);
    for (const r of [members, names, orders, pieces]) if (r.error) throw new Error(r.error.message);
    for (const m of members.data) ids.add(m.user_id);
    for (const p of names.data) ids.add(p.id);
    for (const o of orders.data) if (o.user_id) ids.add(o.user_id);
    for (const p of pieces.data) ids.add(p.user_id);
    if (mail.data) ids.add(mail.data);
    const people = [];
    for (const id of [...ids].slice(0, 25)) {
      const [m, p, n] = await Promise.all([memberOf(id), personOf(id), db().from("member_pieces").select("id", { count: "exact", head: true }).eq("user_id", id)]);
      people.push({ id, koreId: m.kore_id, username: m.username, state: m.state, name: p.name, avatar: p.avatar, email: p.email, pieces: n.count ?? 0 });
    }
    return { people, orders: orders.data as any[] };
  });

export const deskCustomer = createServerFn({ method: "POST" })
  .inputValidator((d: Token & { id: string }) => d)
  .handler(async ({ data }) => {
    await requireAdminUser(data.token);
    const [m, person, tier, orders, pieces, fit, flags, messages, phones, log] = await Promise.all([
      memberOf(data.id), personOf(data.id), tierOf(data.id),
      db().from("orders").select("id, receipt_no, status, total_amount, currency, items, created_at, courier, tracking, fit_version, address_json, payment_ref, member_pieces(serial)").eq("user_id", data.id).order("created_at", { ascending: false }),
      db().from("member_pieces").select("id, serial, piece_name, colorway, size, status, frozen_reason, public_token, piece_heirs(heir_name, heir_email)").eq("user_id", data.id).order("serial"),
      db().from("fit_profiles").select("version, fit, warnings, created_at").eq("user_id", data.id).order("version", { ascending: false }).limit(5),
      db().from("kore_flags").select("*").eq("member_id", data.id).order("last_at", { ascending: false }).limit(20),
      db().from("kore_messages").select("id, channel, subject, status, created_at").eq("user_id", data.id).order("created_at", { ascending: false }).limit(20),
      db().from("kore_devices").select("label, last_seen_at").eq("user_id", data.id).is("revoked_at", null),
      db().from("kore_audit").select("at, actor, action, detail").or(`actor.eq.${data.id},subject.eq.${data.id}`).order("id", { ascending: false }).limit(30),
    ]);
    return {
      id: data.id, koreId: m.kore_id, username: m.username, state: m.state, since: m.created_at, phone: m.phone, phoneConfirmed: !!m.phone_confirmed_at,
      ...person, tier, orders: (orders.data ?? []) as any[], pieces: (pieces.data ?? []) as any[], fit: (fit.data ?? []) as any[],
      flags: (flags.data ?? []) as any[], messages: (messages.data ?? []) as any[], phones: (phones.data ?? []) as any[], log: (log.data ?? []) as any[],
    };
  });

export const deskHoldMember = createServerFn({ method: "POST" })
  .inputValidator((d: Token & { id: string; hold: boolean; reason: string }) => d)
  .handler(async ({ data }) => {
    const admin = await requireAdminUser(data.token);
    if (!data.reason.trim()) throw new Error("Write the reason. It is kept in the log.");
    await memberOf(data.id);
    must(await db().from("kore_members").update({ state: data.hold ? "frozen" : "active" }).eq("user_id", data.id));
    if (data.hold) must(await db().rpc("kore_end_card_sessions", { p_user: data.id }));
    await audit(`admin:${admin.email}`, data.hold ? "account.held" : "account.released", data.id, { reason: data.reason });
    return { ok: true };
  });

/** A new card for a customer who lost theirs. The old one stops working; the KORE ID stays. */
export const deskNewCard = createServerFn({ method: "POST" })
  .inputValidator((d: Token & { id: string }) => d)
  .handler(async ({ data }) => {
    const admin = await requireAdminUser(data.token);
    const m = await memberOf(data.id);
    const version = m.card_version + 1;
    must(await db().from("kore_members").update({ card_version: version }).eq("user_id", data.id));
    must(await db().rpc("kore_end_card_sessions", { p_user: data.id }));
    await audit(`admin:${admin.email}`, "card.replaced", m.kore_id, { version });
    const email = (await personOf(data.id)).email;
    await tell({ userId: data.id, email }, "Your KORE card was replaced", "KORE has issued you a new card. Your old one no longer opens your space.", `card:${data.id}:${version}`);
    return { version };
  });

export const deskHoldPiece = createServerFn({ method: "POST" })
  .inputValidator((d: Token & { id: string; hold: boolean; reason: string }) => d)
  .handler(async ({ data }) => {
    const admin = await requireAdminUser(data.token);
    if (!data.reason.trim()) throw new Error("Write the reason. It is kept in the log.");
    must(await db().from("member_pieces").update(data.hold ? { frozen_at: new Date().toISOString(), frozen_reason: "house" } : { frozen_at: null, frozen_reason: null }).eq("id", data.id));
    if (!data.hold) await db().from("piece_reports").update({ status: "closed", closed_at: new Date().toISOString() }).eq("piece_id", data.id).eq("status", "open");
    await logEvent(data.id, data.hold ? "held" : "released", data.reason.trim(), `admin:${admin.email}`, false);
    await audit(`admin:${admin.email}`, data.hold ? "piece.held" : "piece.released", data.id, { reason: data.reason });
    return { ok: true };
  });

/** What a piece has sold for, each time. Seen here and nowhere else. */
export const deskPiece = createServerFn({ method: "POST" })
  .inputValidator((d: Token & { id: string }) => d)
  .handler(async ({ data }) => {
    await requireAdminUser(data.token);
    const [{ data: owners }, { data: events }, { data: scans }] = await Promise.all([
      db().from("ownership_history").select("via, price_ngn, from_at, to_at, email, kore_id").eq("piece_id", data.id).order("from_at"),
      db().from("piece_events").select("kind, note, actor, public, created_at").eq("piece_id", data.id).order("seq"),
      db().from("scan_logs").select("created_at, country, is_owner, live").eq("piece_id", data.id).order("created_at", { ascending: false }).limit(20),
    ]);
    return { owners: (owners ?? []) as any[], events: (events ?? []) as any[], scans: (scans ?? []) as any[] };
  });

// --- Orders ---------------------------------------------------------------------

export const deskShipping = createServerFn({ method: "POST" })
  .inputValidator((d: Token & { receipt: string; courier: string; tracking: string }) => d)
  .handler(async ({ data }) => {
    const admin = await requireAdminUser(data.token);
    const { data: o } = await db().from("orders").update({ courier: data.courier.trim() || null, tracking: data.tracking.trim() || null }).eq("receipt_no", Number(data.receipt.replace(/\D/g, "")) || 0).select("id").maybeSingle();
    if (!o) throw new Error("No order has that receipt number.");
    await audit(`admin:${admin.email}`, "order.courier", o.id, { courier: data.courier, tracking: data.tracking });
    return { ok: true };
  });

/** Gives an order its numbers: after its edition opens, or once the house accepts a payment it checked by hand. */
export const deskSettleOrder = createServerFn({ method: "POST" })
  .inputValidator((d: Token & { id: string; accept?: boolean }) => d)
  .handler(async ({ data }) => {
    const admin = await requireAdminUser(data.token);
    const { data: o } = await db().from("orders").select("*").eq("id", data.id).maybeSingle();
    if (!o) throw new Error("Order not found.");
    if (o.status === "review") {
      if (!data.accept) throw new Error("This payment did not match. Accept it first.");
      must(await db().from("orders").update({ status: "paid", payment_check: `accepted by ${admin.email}` }).eq("id", o.id));
      await audit(`admin:${admin.email}`, "payment.accepted", o.id, { reference: o.payment_ref });
    }
    await registerOrderPieces(o.payment_ref, o.customer_email);
    const { data: after } = await db().from("orders").select("registry_status, registry_note").eq("id", o.id).single();
    await audit(`admin:${admin.email}`, "order.numbers", o.id, after);
    if (after.registry_status !== "assigned") throw new Error(after.registry_note ?? "Numbers could not be assigned yet.");
    await db().from("kore_flags").update({ status: "closed", closed_by: admin.email }).eq("order_id", o.id);
    return { ok: true };
  });

// --- Requests and invitations --------------------------------------------------------

export const deskReleaseMode = createServerFn({ method: "POST" })
  .inputValidator((d: Token & { invite: boolean }) => d)
  .handler(async ({ data }) => {
    const admin = await requireAdminUser(data.token);
    must(await db().from("site_settings").upsert({ key: "releases", value: { mode: data.invite ? "invite" : "open" } }, { onConflict: "key" }));
    await audit(`admin:${admin.email}`, "releases.mode", null, { invite: data.invite });
    return { ok: true };
  });

export const deskDecideRequest = createServerFn({ method: "POST" })
  .inputValidator((d: Token & { id: string; invite: boolean; days?: number }) => d)
  .handler(async ({ data }) => {
    const admin = await requireAdminUser(data.token);
    const days = Math.min(Math.max(Math.floor(data.days ?? 3), 1), 60);
    const until = new Date(Date.now() + days * 86_400_000).toISOString();
    const r = must(await db().from("piece_requests").update(data.invite ? { status: "invited", invited_until: until, decided_by: admin.email } : { status: "declined", decided_by: admin.email }).eq("id", data.id).select("*").single());
    await audit(`admin:${admin.email}`, data.invite ? "request.invited" : "request.declined", r.user_id, { slug: r.product_slug, colorway: r.colorway });
    if (data.invite) {
      const p = await personOf(r.user_id);
      await tell({ userId: r.user_id, email: p.email }, "The house has a piece for you", `Your request was accepted. You have ${days} day${days === 1 ? "" : "s"} to take it.`, `invite:${r.id}:${until}`);
    }
    return { ok: true };
  });

// --- Messages and log -------------------------------------------------------------------

export const deskMessages = createServerFn({ method: "POST" })
  .inputValidator((d: Token) => d)
  .handler(async ({ data }) => {
    await requireAdminUser(data.token);
    const { data: rows } = await db().from("kore_messages").select("*").order("created_at", { ascending: false }).limit(200);
    return { messages: (rows ?? []) as any[] };
  });

export const deskSendWaiting = createServerFn({ method: "POST" })
  .inputValidator((d: Token) => d)
  .handler(async ({ data }) => {
    await requireAdminUser(data.token);
    return { sent: await sendWaiting() };
  });

export const deskMarkSent = createServerFn({ method: "POST" })
  .inputValidator((d: Token & { id: string }) => d)
  .handler(async ({ data }) => {
    const admin = await requireAdminUser(data.token);
    must(await db().from("kore_messages").update({ status: "sent", sent_at: new Date().toISOString(), error: null }).eq("id", data.id));
    await audit(`admin:${admin.email}`, "message.sent_by_hand", data.id);
    return { ok: true };
  });

export const deskLog = createServerFn({ method: "POST" })
  .inputValidator((d: Token & { before?: number }) => d)
  .handler(async ({ data }) => {
    await requireAdminUser(data.token);
    let q = db().from("kore_audit").select("id, at, actor, action, subject, detail").order("id", { ascending: false }).limit(100);
    if (data.before) q = q.lt("id", data.before);
    const { data: rows } = await q;
    const { data: check } = await db().rpc("kore_verify_audit").maybeSingle();
    // People read better as KORE IDs than as database keys.
    const ids = [...new Set((rows ?? []).map((r: any) => r.actor).filter((a: string) => /^[0-9a-f-]{36}$/.test(a ?? "")))];
    const { data: people } = ids.length ? await db().from("kore_members").select("user_id, kore_id").in("user_id", ids) : { data: [] };
    const name = new Map((people ?? []).map((m: any) => [m.user_id, m.kore_id]));
    return { rows: (rows ?? []).map((r: any) => ({ ...r, actor: name.get(r.actor) ?? r.actor })) as any[], check: check as any };
  });

export const deskSealAll = createServerFn({ method: "POST" })
  .inputValidator((d: Token) => d)
  .handler(async ({ data }) => {
    const admin = await requireAdminUser(data.token);
    if (!passportReady()) throw new Error("Set KORE_PASSPORT_SECRET first.");
    const n = await sealNew();
    await audit(`admin:${admin.email}`, "histories.signed", null, { pieces: n });
    return { signed: n };
  });
