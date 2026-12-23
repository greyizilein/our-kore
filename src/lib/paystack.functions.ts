import { createServerFn } from "@tanstack/react-start";
import { db, tierOf } from "@/lib/members.server";
import { loadCatalogue } from "@/lib/catalog.server";
import { paystack, PLANS, sealDeal, settle, type Line } from "@/lib/payments.server";
import { userFromToken } from "@/lib/registry.server";
import { SHIPPING_OPTIONS } from "@/lib/shipping";

/** Minutes a number is kept for someone who has gone to pay. */
const HOLD_MINUTES = 30;

function siteOrigin(): string {
  const env = process.env.PUBLIC_SITE_URL || process.env.SITE_URL || process.env.VITE_PUBLIC_SITE_URL;
  if (env) return env.replace(/\/$/, "");
  return "https://kore-umber-eta.vercel.app";
}

const reference = (prefix: string) => `${prefix}_${Date.now()}_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;

function tierToEurAmount(tier: string): number {
  const map: Record<string, number> = { access: 50, reserve: 75, atelier: 120, circle: 2500 };
  return map[tier] ?? 50;
}

async function getEurNgnRate(): Promise<number> {
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/EUR", {
      signal: AbortSignal.timeout(5000),
    });
    const json = await res.json() as any;
    const rate = json?.rates?.NGN;
    if (typeof rate === "number" && rate > 100) return rate;
  } catch { /* fall through to fallback */ }
  return 1750;
}

// --- Orders -----------------------------------------------------------------

/**
 * Opens Paystack for a bag. Only what and how many comes from the browser: the
 * price, the delivery cost and what may be bought are decided here.
 */
export const initPaystackCheckout = createServerFn({ method: "POST" })
  .inputValidator((d: {
    token?: string;
    email: string;
    items: Array<{ slug: string; size: string; color: string; qty: number }>;
    shipping_method: string;
    address_json: Record<string, string>;
  }) => d)
  .handler(async ({ data }) => {
    const user = await userFromToken(data.token);
    const email = (user?.email ?? data.email ?? "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter your email address.");
    if (!data.items?.length || data.items.length > 20) throw new Error("Your bag is empty.");
    const ship = SHIPPING_OPTIONS.find((s) => s.id === data.shipping_method);
    if (!ship) throw new Error("Choose how it travels.");

    const catalogue = await loadCatalogue(await tierOf(user?.id));
    const items: Line[] = data.items.map((l) => {
      const p = catalogue.find((x) => x.slug === l.slug);
      if (!p) throw new Error("A piece in your bag is no longer on release.");
      const qty = Math.floor(Number(l.qty));
      if (!(qty >= 1 && qty <= 5)) throw new Error("Choose between 1 and 5 of each piece.");
      if (!p.colorways.some((c) => c.name === l.color)) throw new Error(`${p.name} does not come in that colour.`);
      if (!p.sizes.includes(l.size) && l.size !== "Made to measure") throw new Error(`${p.name} does not come in that size.`);
      return { slug: p.slug, size: l.size, color: l.color, qty, price: p.price };
    });
    const currency = catalogue.find((p) => p.slug === items[0].slug)!.currency;
    if (items.some((i) => catalogue.find((p) => p.slug === i.slug)!.currency !== currency)) throw new Error("Please pay for pieces in different currencies separately.");
    const amount = items.reduce((n, i) => n + i.price * i.qty, 0) + ship.price;
    if (!(amount > 0)) throw new Error("This piece has no price yet.");

    const { data: rule } = await db().from("site_settings").select("value").eq("key", "releases").maybeSingle();
    if (rule?.value?.mode === "invite") {
      if (!user) throw new Error("Sign in first. Pieces go to the people the house invites.");
      const { data: invites } = await db().from("piece_requests").select("product_slug, colorway, invited_until").eq("user_id", user.id).eq("status", "invited");
      const invited = (i: Line) => (invites ?? []).some((v: any) => v.product_slug === i.slug && v.colorway === i.color && (!v.invited_until || Date.parse(v.invited_until) > Date.now()));
      if (!items.every(invited)) throw new Error("This piece is given by invitation. Request it on its page and the house will answer.");
      if (items.some((i) => i.qty > 1)) throw new Error("An invitation is for one piece.");
    }

    const ref = reference("kore");
    const hold = await db().rpc("kore_hold_pieces", { p_ref: ref, p_items: items, p_minutes: HOLD_MINUTES, p_user: user?.id ?? null, p_email: email });
    if (hold.error && /KORE_COMPLETE/.test(hold.error.message)) {
      throw new Error("Every number is taken or being paid for right now. If someone does not finish, it will be free again within half an hour.");
    }
    if (hold.error) console.error("[hold]", hold.error.message);

    const tx = await paystack("/transaction/initialize", {
      email, amount, currency, reference: ref,
      callback_url: `${siteOrigin()}/checkout/return`,
      metadata: {
        ...sealDeal({ ref, kind: "order", amount, currency, user: user?.id ?? null, items }),
        shipping_method: ship.id,
        address: data.address_json,
      },
    });
    const held = (hold.data?.pieces ?? []) as { numbers: string[] | null; total: number }[];
    return {
      authorization_url: tx.authorization_url as string,
      reference: tx.reference as string,
      held: held.flatMap((h) => h.numbers ?? []),
      heldUntil: (hold.data?.until ?? null) as string | null,
    };
  });

export const verifyPaystackPayment = createServerFn({ method: "POST" })
  .inputValidator((d: { reference: string }) => d)
  .handler(async ({ data }) => {
    const tx = await paystack(`/transaction/verify/${encodeURIComponent(data.reference)}`);
    const paid = tx.status === "success";
    const done = paid ? await settle(tx) : { ok: false };
    return { success: paid && done.ok, review: paid && !done.ok, status: tx.status as string, reference: tx.reference as string };
  });

// --- Memberships --------------------------------------------------------------

export const initSubscriptionCheckout = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string; tier: string }) => d)
  .handler(async ({ data }) => {
    const user = await userFromToken(data.token);
    if (!user?.email) throw new Error("Please sign in again.");
    if (!(data.tier in PLANS())) throw new Error("Choose a membership.");
    const ref = reference("kore_sub");
    const amount = Math.round(tierToEurAmount(data.tier) * (await getEurNgnRate())) * 100;
    const plan = PLANS()[data.tier];
    const tx = await paystack("/transaction/initialize", {
      email: user.email, amount, currency: "NGN", reference: ref,
      callback_url: `${siteOrigin()}/subscribe/return`,
      metadata: { ...sealDeal({ ref, kind: "membership", amount: plan ? 1 : amount, currency: "NGN", user: user.id, tier: data.tier }), type: "subscription", user_id: user.id },
      ...(plan ? { plan } : {}),
    });
    return { authorization_url: tx.authorization_url as string, reference: tx.reference as string };
  });

/** The membership comes from the signed payment, never from the page address. */
export const verifySubscriptionPayment = createServerFn({ method: "POST" })
  .inputValidator((d: { reference: string }) => d)
  .handler(async ({ data }) => {
    const tx = await paystack(`/transaction/verify/${encodeURIComponent(data.reference)}`);
    const done = tx.status === "success" ? await settle(tx) : { ok: false, kind: "membership" };
    return { success: done.ok && done.kind === "membership", status: tx.status as string };
  });
