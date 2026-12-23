// Server-only helpers for the KORE piece registry. Never import from client code.
import { createClient } from "@supabase/supabase-js";
import { passportReady, readRecord, signRecord } from "@/lib/passport.server";
import { supabaseAdmin } from "@/integrations/kore-supabase/admin.server";

// The generated Supabase types do not know the registry tables yet.
function db(): any {
  return supabaseAdmin;
}
import { KORE_SUPABASE_URL, KORE_SUPABASE_ANON_KEY } from "@/integrations/kore-supabase/client";

export async function userFromToken(token?: string | null) {
  if (!token) return null;
  const url = process.env.KORE_SUPABASE_URL || KORE_SUPABASE_URL;
  const anon =
    process.env.KORE_SUPABASE_ANON_KEY || process.env.KORE_SUPABASE_PUBLISHABLE_KEY || KORE_SUPABASE_ANON_KEY;
  const c = createClient(url, anon, { global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data, error } = await c.auth.getUser(token);
  if (error || !data.user) return null;
  return data.user;
}

export async function requireUser(token?: string | null) {
  const u = await userFromToken(token);
  if (!u) throw new Error("Please sign in again.");
  return u;
}

export async function logEvent(pieceId: string, kind: string, note: string, actor = "system", isPublic = true) {
  const { error } = await db().from("piece_events").insert({ piece_id: pieceId, kind, note, actor, public: isPublic } as any);
  if (error) throw new Error(error.message);
  await sealHistory(pieceId);
}

/** Signs the latest entry of a piece's history. Call it after anything is added. */
export async function sealHistory(pieceId: string) {
  if (!passportReady()) return;
  const { data } = await db().from("piece_events").select("seq, hash").eq("piece_id", pieceId).order("seq", { ascending: false }).limit(1).maybeSingle();
  if (!data?.hash) return;
  await db().from("piece_seals").upsert(
    { piece_id: pieceId, seq: data.seq, hash: data.hash, signature: signRecord({ t: "seal", p: pieceId, s: data.seq, h: data.hash }) },
    { onConflict: "piece_id,seq", ignoreDuplicates: true },
  );
}

/** Signs pieces that have never been signed: a new edition, or numbers made before the secret was set. */
export async function sealNew(editionId?: string) {
  if (!passportReady()) return 0;
  let n = 0;
  for (let from = 0; ; from += 500) {
    let q = db().from("member_pieces").select("id, piece_events(seq, hash), piece_seals(seq)").order("id").range(from, from + 499);
    if (editionId) q = q.eq("edition_id", editionId);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    const rows = [];
    for (const p of data ?? []) {
      if (p.piece_seals.length || !p.piece_events.length) continue;
      const last = p.piece_events.reduce((a: any, b: any) => (b.seq > a.seq ? b : a));
      rows.push({ piece_id: p.id, seq: last.seq, hash: last.hash, signature: signRecord({ t: "seal", p: p.id, s: last.seq, h: last.hash }) });
    }
    if (rows.length) {
      const r = await db().from("piece_seals").upsert(rows, { onConflict: "piece_id,seq", ignoreDuplicates: true });
      if (r.error) throw new Error(r.error.message);
      n += rows.length;
    }
    if ((data ?? []).length < 500) return n;
  }
}

/** Checks every entry locks the one before it, and that the last one carries KORE's signature. */
export async function checkHistory(pieceId: string) {
  const [{ data: chain }, { data: seal }] = await Promise.all([
    db().rpc("kore_verify_chain", { p_piece: pieceId }).maybeSingle(),
    db().from("piece_seals").select("seq, hash, signature").eq("piece_id", pieceId).order("seq", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const signed = seal && passportReady() ? readRecord(seal.signature) : null;
  const sealed = !!signed && signed.p === pieceId && signed.s === chain?.head_seq && signed.h === chain?.head;
  return { ok: !!chain?.ok && sealed, entries: (chain?.entries ?? 0) as number, head: (chain?.head ?? "") as string };
}

/**
 * After a payment is confirmed: store the buyer's email on the order and give
 * the order its numbered pieces. Safe to call more than once for the same order
 * (the database function is idempotent). Never throws: a registry problem must
 * not break the buyer's checkout; it is recorded on the order for the admin.
 */
export async function registerOrderPieces(reference: string, customerEmail?: string | null) {
  try {
    const { data: order } = await db()
      .from("orders")
      .select("id, customer_email")
      .eq("payment_ref", reference)
      .maybeSingle();
    if (!order) return 0;
    const o = order as { id: string; customer_email: string | null };
    if (customerEmail && !o.customer_email) {
      await db().from("orders").update({ customer_email: customerEmail.toLowerCase() } as any).eq("id", o.id);
    }
    const { data, error } = await db().rpc("kore_assign_pieces_for_order" as any, { p_order_id: o.id } as any);
    if (error) {
      await db()
        .from("orders")
        .update({ registry_status: "error", registry_note: error.message } as any)
        .eq("id", o.id);
      return 0;
    }
    const { data: mine } = await db().from("member_pieces").select("id").eq("order_id", o.id);
    for (const p of mine ?? []) await sealHistory(p.id);
    return (data as number) ?? 0;
  } catch (e) {
    console.error("[registry] registerOrderPieces failed", e);
    return 0;
  }
}

/**
 * Attach every piece bought with (or transferred to) this email to the signed-in
 * account. Called when the owner opens their space, so a guest checkout or a
 * transfer to a new person lands in their space the first time they sign in.
 */
export async function attachPiecesByEmail(userId: string, email?: string | null, confirmed = false) {
  // An address nobody has confirmed proves nothing about who bought what.
  if (!email || !confirmed) return 0;
  const lower = email.toLowerCase();
  const { data: rows } = await db()
    .from("member_pieces")
    .select("id")
    .is("user_id", null)
    .is("frozen_at", null)
    .eq("buyer_email", lower);
  const ids = ((rows ?? []) as Array<{ id: string }>).map((r) => r.id);
  if (ids.length === 0) return 0;
  const now = new Date().toISOString();
  await db()
    .from("member_pieces")
    .update({ user_id: userId, claimed_at: now, unlocked_at: now } as any)
    .in("id", ids)
    .is("user_id", null);
  await db().from("orders").update({ user_id: userId } as any).is("user_id", null).eq("customer_email", lower);
  await db()
    .from("ownership_history")
    .update({ user_id: userId } as any)
    .in("piece_id", ids)
    .eq("email", lower)
    .is("to_at", null);
  for (const id of ids) await logEvent(id, "claimed", "Linked to its owner's KORE space.");
  return ids.length;
}

/** A name that never exposes the owner to strangers: "A. O." or "Owner". */
export function initials(name?: string | null, email?: string | null) {
  const src = (name || "").trim();
  if (src) {
    return src
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase() + ".")
      .join(" ");
  }
  if (email) return email[0]!.toUpperCase() + ".";
  return "Owner";
}

/** Same rule as the admin console: KORE_ADMIN_EMAILS, the owner, or the first account. */
export async function isAdmin(userId: string, email: string | undefined): Promise<boolean> {
  const envList = (process.env.KORE_ADMIN_EMAILS || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const list = [...new Set([...envList, "grey.izilein@gmail.com"])];
  if (email && list.includes(email.toLowerCase())) return true;
  try {
    const { data } = await db().auth.admin.listUsers({ page: 1, perPage: 1000 });
    const users = ((data as any)?.users ?? []) as Array<{ id: string; created_at: string }>;
    if (users.length === 0) return false;
    const earliest = [...users].sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())[0];
    return !!earliest && earliest.id === userId;
  } catch {
    return false;
  }
}
