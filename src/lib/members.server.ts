// Server-only helpers for customers: their KORE ID, limits, alerts and the audit log.
import { getRequestHeader } from "@tanstack/react-start/server";
import { supabaseAdmin } from "@/integrations/kore-supabase/admin.server";
import { makeKoreId } from "@/lib/kore-id";
import { fingerprint, passportReady, random } from "@/lib/passport.server";
import { requireUser } from "@/lib/registry.server";

export const db = (): any => supabaseAdmin;

/** Throws the database's own message, or returns the data. */
export function must<T = any>(r: { data: any; error: any }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data as T;
}

export type Member = {
  user_id: string; kore_id: string; username: string | null; username_changed_at: string | null; show_public: boolean; passport_colour: string | null;
  date_of_birth: string | null; sex: string | null; city: string | null;
  phone: string | null; phone_confirmed_at: string | null; phone_code_hash: string | null; phone_code_expires_at: string | null;
  state: "active" | "frozen"; card_version: number; pin_hash: string | null; password_changed_at: string | null; created_at: string;
};
type User = Awaited<ReturnType<typeof requireUser>>;

/** The customer's record. Their KORE ID is issued the first time it is needed. */
export async function memberOf(userId: string): Promise<Member> {
  const { data } = await db().from("kore_members").select("*").eq("user_id", userId).maybeSingle();
  if (data) return data;
  for (let i = 0; ; i++) {
    const r = await db().rpc("kore_create_member", { p_user: userId, p_kore_id: makeKoreId(random) });
    if (!r.error) {
      await audit(userId, "kore_id.issued", r.data.kore_id);
      return r.data;
    }
    if (i > 3 || r.error.code !== "23505") throw new Error(r.error.message);
  }
}

export async function requireMember(token?: string | null) {
  const user = await requireUser(token);
  const member = await memberOf(user.id);
  if (member.state === "frozen") throw new Error("This account is on hold. Message KORE to sort it out.");
  return { user, member, ready: !!user.email_confirmed_at && !!member.phone_confirmed_at };
}

/** For anything that moves or proves ownership. */
export async function requireReady(token?: string | null) {
  const m = await requireMember(token);
  if (!m.user.email_confirmed_at) throw new Error("Confirm your email first. The link is in your inbox.");
  if (!m.member.phone_confirmed_at) throw new Error("Confirm your phone first, in My ID card.");
  return m;
}

/**
 * A password or email link used in the last 10 minutes. Opening the space with a
 * card does not count, so a stolen card and PIN can never move a piece.
 */
export async function requireFresh(token?: string | null): Promise<User> {
  const user = await requireUser(token);
  const claims = JSON.parse(Buffer.from(token!.split(".")[1], "base64url").toString()) as {
    session_id?: string; amr?: { method: string; timestamp: number }[];
  };
  const [{ data: card }, { data: m }] = await Promise.all([
    db().from("kore_card_sessions").select("session_id").eq("session_id", claims.session_id ?? "").maybeSingle(),
    db().from("kore_members").select("password_changed_at").eq("user_id", user.id).maybeSingle(),
  ]);
  const newPassword = !!m?.password_changed_at && Date.now() - Date.parse(m.password_changed_at) < 86_400_000;
  const proof = (claims.amr ?? []).filter((a) => (a.method === "password" ? !newPassword : ["otp", "magiclink", "recovery", "oauth"].includes(a.method)));
  const last = Math.max(0, ...proof.map((a) => a.timestamp));
  if (card || Date.now() / 1000 - last > 600) throw new Error("CONFIRM_SIGN_IN");
  return user;
}

export async function allow(key: string, max: number, seconds: number, record = true): Promise<boolean> {
  return must<boolean>(await db().rpc("kore_allow", { p_key: key, p_max: max, p_seconds: seconds, p_record: record }));
}

export function visitor() {
  const ip = (getRequestHeader("x-real-ip") || getRequestHeader("cf-connecting-ip") || getRequestHeader("x-forwarded-for") || "").split(",")[0].trim();
  const country = getRequestHeader("x-vercel-ip-country") || getRequestHeader("cf-ipcountry") || null;
  return { ip: ip && passportReady() ? fingerprint("ip", ip) : "unknown", country };
}

export async function audit(actor: string, action: string, subject?: string | null, detail: Record<string, unknown> = {}) {
  const { error } = await db().from("kore_audit").insert({ actor, action, subject: subject ?? null, detail });
  if (error) console.error("[audit]", action, error.message);
}

type Flag = {
  kind: string; severity?: "look" | "act"; title: string; detail?: string;
  member?: string | null; piece?: string | null; order?: string | null; dedupe: string;
};

/** Raises an alert on the desk. The same alert again only adds to its count. */
export async function flag(f: Flag) {
  const row = { kind: f.kind, severity: f.severity ?? "look", title: f.title, detail: f.detail ?? null, member_id: f.member ?? null, piece_id: f.piece ?? null, order_id: f.order ?? null, dedupe: f.dedupe };
  const { error } = await db().from("kore_flags").insert(row);
  if (error?.code === "23505") {
    const { data: old } = await db().from("kore_flags").select("id, hits").eq("dedupe", f.dedupe).maybeSingle();
    if (old) await db().from("kore_flags").update({ hits: old.hits + 1, last_at: new Date().toISOString(), status: "open", detail: row.detail }).eq("id", old.id);
    return;
  }
  if (error) { console.error("[flag]", error.message); return; }
  const { tellHouse } = await import("@/lib/messages.server");
  await tellHouse(f.title, f.detail ?? "");
}

const plainEmail = (e: string) => {
  const [name, host] = e.toLowerCase().split("@");
  const base = name.split("+")[0];
  return host === "gmail.com" || host === "googlemail.com" ? `${base.replace(/\./g, "")}@gmail.com` : `${base}@${host}`;
};

/** Looks for a second account that belongs to the same person. */
export async function checkDuplicates(user: { id: string; email?: string }, phone?: string | null) {
  if (phone) {
    const { data } = await db().from("kore_members").select("user_id, kore_id").eq("phone", phone).not("phone_confirmed_at", "is", null).neq("user_id", user.id);
    for (const m of data ?? []) {
      await flag({ kind: "duplicate", title: "Two accounts share a phone number", detail: `The other account is ${m.kore_id}.`, member: user.id, dedupe: `dup-phone:${[user.id, m.user_id].sort().join(":")}` });
    }
  }
  if (user.email) {
    const mine = plainEmail(user.email);
    const { data } = await db().auth.admin.listUsers({ page: 1, perPage: 1000 });
    for (const u of data?.users ?? []) {
      if (u.id !== user.id && u.email && plainEmail(u.email) === mine) {
        await flag({ kind: "duplicate", title: "Two accounts use the same mailbox", detail: "The addresses differ only by dots or a + tag.", member: user.id, dedupe: `dup-email:${[user.id, u.id].sort().join(":")}` });
      }
    }
  }
}

export async function personOf(userId: string) {
  const [{ data: p }, { data: u }] = await Promise.all([
    db().from("profiles").select("full_name, avatar_url").eq("id", userId).maybeSingle(),
    db().auth.admin.getUserById(userId),
  ]);
  const meta = u?.user?.user_metadata ?? {};
  return {
    name: (p?.full_name || meta.full_name || null) as string | null,
    avatar: (p?.avatar_url || meta.avatar_url || null) as string | null,
    email: (u?.user?.email ?? null) as string | null,
  };
}

/** Keeps pictures only: checks what the file is, not what it says it is. */
export function readImage(base64: string, maxBytes = 5_000_000) {
  const buf = Buffer.from(base64, "base64");
  if (buf.length > maxBytes) throw new Error("Each picture can be up to 5 MB.");
  const type =
    buf.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) ? "jpeg"
    : buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ? "png"
    : buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP" ? "webp"
    : null;
  if (!type) throw new Error("Use a JPG, PNG or WebP picture.");
  return { buf, ext: type === "jpeg" ? "jpg" : type, type: `image/${type}` };
}

export async function saveCarePhotos(userId: string, photos: string[] | undefined) {
  const paths: string[] = [];
  for (const b64 of (photos ?? []).slice(0, 4)) {
    const img = readImage(b64);
    const path = `${userId}/${crypto.randomUUID()}.${img.ext}`;
    const { error } = await db().storage.from("care").upload(path, img.buf, { contentType: img.type });
    if (error) throw new Error("A picture could not be saved. Try again.");
    paths.push(path);
  }
  return paths;
}

/** Links that open private pictures for ten minutes. */
export async function photoLinks(paths: string[]) {
  const out: string[] = [];
  for (const p of paths) {
    const { data } = await db().storage.from("care").createSignedUrl(p, 600);
    if (data?.signedUrl) out.push(data.signedUrl);
  }
  return out;
}

const RANK = ["access", "reserve", "atelier", "circle"];
/** The membership this person has paid for and still holds. */
export async function tierOf(userId?: string | null): Promise<string | null> {
  if (!userId) return null;
  const { data } = await db().from("subscriptions").select("*").eq("user_id", userId).maybeSingle();
  if (!data || data.status !== "active") return null;
  if (data.renews_at && Date.parse(data.renews_at) < Date.now()) return null;
  return data.tier;
}
export const tierReaches = (tier: string | null, needed: string) => !!tier && RANK.indexOf(tier) >= RANK.indexOf(needed);
