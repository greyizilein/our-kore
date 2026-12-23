// What a payment has to prove before KORE hands over a number or a membership.
// The price is worked out on the server, signed, and travels with the payment.
// When the money arrives it must match the signed price.
import { createHmac, timingSafeEqual } from "node:crypto";
import { audit, db, flag } from "@/lib/members.server";
import { registerOrderPieces } from "@/lib/registry.server";
import { tell } from "@/lib/messages.server";

export const PAYSTACK_API = process.env.PAYSTACK_API_URL || "https://api.paystack.co";

export function paystackKey() {
  const k = process.env.PAYSTACK_SECRET_KEY;
  if (!k) throw new Error("PAYSTACK_SECRET_KEY not configured.");
  return k;
}

export type Line = { slug: string; size: string; color: string; qty: number; price: number };
export type Deal = {
  ref: string;
  kind: "order" | "membership";
  amount: number; // minor units: exactly what Paystack must report
  currency: string;
  user: string | null;
  items?: Line[];
  tier?: string;
};

const seal = (text: string) => createHmac("sha256", paystackKey()).update("kore-deal:" + text).digest("hex");

/** Metadata for Paystack: the deal as one string, and its signature. */
export function sealDeal(deal: Deal) {
  const text = JSON.stringify(deal);
  return { kore_deal: text, kore_seal: seal(text) };
}

function openDeal(meta: any): Deal | null {
  const text = meta?.kore_deal;
  const given = String(meta?.kore_seal ?? "");
  if (typeof text !== "string") return null;
  const want = seal(text);
  if (given.length !== want.length || !timingSafeEqual(Buffer.from(given), Buffer.from(want))) return null;
  return JSON.parse(text);
}

export async function paystack(path: string, body?: unknown) {
  const res = await fetch(`${PAYSTACK_API}${path}`, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Bearer ${paystackKey()}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20000),
  });
  const json: any = await res.json().catch(() => ({}));
  if (!res.ok || !json?.status) throw new Error(json?.message || `Paystack did not answer (${res.status}).`);
  return json.data;
}

const metaOf = (tx: any) => {
  if (typeof tx.metadata !== "string") return tx.metadata ?? {};
  try { return JSON.parse(tx.metadata) ?? {}; } catch { return {}; }
};

export type Settled = { kind: "order" | "membership"; ok: boolean };

/** Records a successful payment. Safe to run twice for the same payment. */
export async function settle(tx: any): Promise<Settled> {
  const meta = metaOf(tx);
  const deal = openDeal(meta);
  const ok = !!deal && deal.ref === tx.reference && Number(tx.amount) >= deal.amount && tx.currency === deal.currency;
  const email = (tx.customer?.email ?? null) as string | null;

  if (deal?.kind === "membership" || meta.type === "subscription") {
    if (!ok || !deal?.user || !deal.tier) {
      await flag({ kind: "payment", severity: "act", title: "A membership payment does not match", detail: `Reference ${tx.reference}. No membership was given.`, dedupe: `pay:${tx.reference}` });
      return { kind: "membership", ok: false };
    }
    await setMembership(deal.user, deal.tier, tx.reference);
    return { kind: "membership", ok: true };
  }

  // A renewal charged by Paystack from one of KORE's own plans.
  const planTier = tierOfPlan(tx.plan?.plan_code ?? tx.plan);
  if (!deal && planTier) {
    const { data: userId } = email ? await db().rpc("kore_user_by_email", { p_email: email }) : { data: null };
    if (userId) await setMembership(userId, planTier, tx.reference);
    return { kind: "membership", ok: !!userId };
  }

  const { data: existing } = await db().from("orders").select("id, status").eq("payment_ref", tx.reference).maybeSingle();
  if (!existing) {
    const { error } = await db().from("orders").insert({
      user_id: ok ? deal!.user : null,
      items: ok ? deal!.items : Array.isArray(meta.items) ? meta.items : [],
      total_amount: Number(tx.amount) / 100,
      currency: tx.currency ?? "NGN",
      shipping_method: meta.shipping_method ?? "std",
      payment_ref: tx.reference,
      address_json: meta.address ?? {},
      status: ok ? "paid" : "review",
    });
    if (error && error.code !== "23505") throw new Error(error.message);
  } else if (existing.status === "review") {
    return { kind: "order", ok: false };
  }
  // These columns arrive with the registry; an order is still kept without them.
  await db().from("orders").update({ payment_check: ok ? "ok" : "mismatch", customer_email: email?.toLowerCase() ?? null }).eq("payment_ref", tx.reference).is("payment_check", null);

  if (!ok) {
    await flag({
      kind: "payment", severity: "act", title: "A payment does not match KORE's price",
      detail: `Reference ${tx.reference}: ${tx.currency} ${Number(tx.amount) / 100} arrived${deal ? `, ${deal.currency} ${deal.amount / 100} was due` : ", with no signed price"}. No number was given.`,
      dedupe: `pay:${tx.reference}`,
    });
    return { kind: "order", ok: false };
  }

  await registerOrderPieces(tx.reference, email);
  if (!existing) {
    const { data: o } = await db().from("orders").select("id, user_id, receipt_no, registry_status, registry_note").eq("payment_ref", tx.reference).maybeSingle();
    if (o) {
      if (o.user_id) {
        const { data: fit } = await db().from("fit_profiles").select("version").eq("user_id", o.user_id).order("version", { ascending: false }).limit(1).maybeSingle();
        if (fit) await db().from("orders").update({ fit_version: fit.version }).eq("id", o.id);
        await db().from("piece_requests").update({ status: "used" }).eq("user_id", o.user_id).eq("status", "invited").in("product_slug", deal!.items!.map((i) => i.slug));
      }
      if (o.registry_status && o.registry_status !== "assigned") {
        await flag({ kind: "order", severity: "act", title: "A paid order has no number yet", detail: o.registry_note ?? "Open its edition, then assign it.", order: o.id, dedupe: `order-number:${o.id}` });
      }
      await audit("system", "order.paid", o.id, { receipt: o.receipt_no });
      await tell({ userId: o.user_id, email, phone: meta.address?.phone || null }, "Your KORE order", "Your payment is confirmed and your number is set aside. You can follow every step in My space.", `order:${o.id}:paid`);
    }
  }
  return { kind: "order", ok: true };
}

export const PLANS = () => ({
  access: process.env.PAYSTACK_PLAN_ACCESS,
  reserve: process.env.PAYSTACK_PLAN_RESERVE,
  atelier: process.env.PAYSTACK_PLAN_ATELIER,
  circle: process.env.PAYSTACK_PLAN_CIRCLE,
}) as Record<string, string | undefined>;

export const tierOfPlan = (code?: string | null) => (code ? Object.entries(PLANS()).find(([, v]) => v && v === code)?.[0] ?? null : null);

export async function setMembership(userId: string, tier: string, reference: string | null) {
  const { data: seen } = await db().from("subscriptions").select("*").eq("user_id", userId).maybeSingle();
  if (seen && reference && seen.payment_ref === reference && seen.status === "active") return;
  // Three days of grace, so a renewal that arrives late does not close the door.
  const until = new Date();
  if (tier === "circle") until.setUTCFullYear(until.getUTCFullYear() + 1);
  else until.setUTCMonth(until.getUTCMonth() + 1);
  until.setUTCDate(until.getUTCDate() + 3);
  const row = { user_id: userId, tier, payment_ref: reference, status: "active", updated_at: new Date().toISOString() };
  const { error } = await db().from("subscriptions").upsert(row, { onConflict: "user_id" });
  if (error) throw new Error(error.message);
  await db().from("subscriptions").update({ renews_at: until.toISOString() }).eq("user_id", userId);
  await db().from("profiles").upsert({ id: userId, membership_tier: tier }, { onConflict: "id" });
  await audit("system", "membership.paid", userId, { tier });
}

/** The current period stays paid for; it is simply not renewed. */
export async function endMembership(email: string | null, userId?: string | null) {
  let id = userId ?? null;
  if (!id && email) id = (await db().rpc("kore_user_by_email", { p_email: email })).data;
  if (!id) return;
  await audit("system", "membership.ending", id);
}
