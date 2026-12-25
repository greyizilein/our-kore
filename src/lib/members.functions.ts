import { createServerFn } from "@tanstack/react-start";
import { THEMES, type PresetName } from "@/lib/theme/theme-context";
import { createClient } from "@supabase/supabase-js";
import { getCookie, getRequestHeader, setCookie } from "@tanstack/react-start/server";
import { KORE_SUPABASE_ANON_KEY, KORE_SUPABASE_URL } from "@/integrations/kore-supabase/client";
import { readKoreId, usernameProblem } from "@/lib/kore-id";
import {
  allow, audit, checkDuplicates, db, flag, memberOf, must, personOf, requireFresh, requireMember, tierOf, visitor,
} from "@/lib/members.server";
import { sendCode, tell, tellHouse, whatsappReady } from "@/lib/messages.server";
import { cardKey, cardProof, codeHashes, hashPin, mac, passportReady, pieceCode, pinMatches, random, randomToken, same } from "@/lib/passport.server";
import { isAdmin, sealHistory } from "@/lib/registry.server";
import { fitWarnings, type Fit } from "@/lib/fit";

const DAY = 86_400_000;
const DEVICE_COOKIE = "kore_device";
const HOUSE_WHATSAPP = "2348139293216";
const hashOf = (label: string, value: string) => mac(label, value).toString("hex");

type Token = { token: string };

// --- My ID card ---------------------------------------------------------------

export const getMyCard = createServerFn({ method: "POST" })
  .inputValidator((d: Token) => d)
  .handler(async ({ data }) => {
    const { user, member } = await requireMember(data.token);
    const [person, tier, { data: devices }, { data: fit }] = await Promise.all([
      personOf(user.id),
      tierOf(user.id),
      db().from("kore_devices").select("id, label, created_at, last_seen_at").eq("user_id", user.id).is("revoked_at", null)
        .gt("expires_at", new Date().toISOString()).order("last_seen_at", { ascending: false }),
      db().from("fit_profiles").select("fit").eq("user_id", user.id).order("version", { ascending: false }).limit(1),
    ]);
    const mayRename = member.username_changed_at ? Date.parse(member.username_changed_at) + 30 * DAY : 0;
    return {
      koreId: member.kore_id,
      username: member.username,
      renameAfter: mayRename > Date.now() ? new Date(mayRename).toISOString() : null,
      showPublic: member.show_public,
      colour: member.passport_colour ?? null,
      dateOfBirth: member.date_of_birth,
      age: member.date_of_birth ? ageOn(member.date_of_birth) : null,
      sex: member.sex,
      city: member.city,
      size: ((fit?.[0] as any)?.fit?.size as string | undefined) || null,
      name: person.name,
      avatar: person.avatar,
      email: user.email ?? null,
      emailConfirmed: !!user.email_confirmed_at,
      phone: member.phone,
      phoneConfirmed: !!member.phone_confirmed_at,
      hasPin: !!member.pin_hash,
      tier,
      since: member.created_at,
      cardVersion: member.card_version,
      cardPath: passportReady() ? `/in#${member.kore_id}.${cardKey(user.id, member.card_version)}` : null,
      proofPath: passportReady() ? `/c#${user.id}.${cardProof(user.id, member.card_version)}` : null,
      devices: (devices ?? []) as { id: string; label: string; created_at: string; last_seen_at: string }[],
    };
  });

export const setUsername = createServerFn({ method: "POST" })
  .inputValidator((d: Token & { username: string }) => d)
  .handler(async ({ data }) => {
    const { user, member } = await requireMember(data.token);
    const name = data.username.trim().replace(/^@/, "");
    const problem = usernameProblem(name);
    if (problem) throw new Error(problem);
    if (name === member.username) return { ok: true };
    if (member.username_changed_at && Date.now() - Date.parse(member.username_changed_at) < 30 * DAY) {
      throw new Error("A username can change once every 30 days.");
    }
    const { error } = await db().from("kore_members").update({ username: name, username_changed_at: new Date().toISOString() }).eq("user_id", user.id);
    if (error?.code === "23505") throw new Error("That username is taken.");
    if (error) throw new Error(error.message);
    await audit(user.id, "username.set", member.kore_id, { username: name });
    return { ok: true };
  });

export const setVisibility = createServerFn({ method: "POST" })
  .inputValidator((d: Token & { show: boolean }) => d)
  .handler(async ({ data }) => {
    const { user, member } = await requireMember(data.token);
    must(await db().from("kore_members").update({ show_public: !!data.show }).eq("user_id", user.id));
    await audit(user.id, "visibility.set", member.kore_id, { show: !!data.show });
    return { ok: true };
  });

/** The owner's colour for their passport and card, from the site's own colours. */
export const setPassportColour = createServerFn({ method: "POST" })
  .inputValidator((d: Token & { colour: string | null }) => d)
  .handler(async ({ data }) => {
    const { user, member } = await requireMember(data.token);
    if (data.colour !== null && !THEMES.includes(data.colour as PresetName)) throw new Error("Pick one of the site's colours.");
    must(await db().from("kore_members").update({ passport_colour: data.colour }).eq("user_id", user.id));
    await audit(user.id, "colour.set", member.kore_id, { colour: data.colour ?? "site" });
    return { ok: true };
  });

/** Whole years since a date of birth. */
function ageOn(born: string) {
  const b = new Date(`${born}T00:00:00Z`), now = new Date();
  const before = now.getUTCMonth() < b.getUTCMonth() || (now.getUTCMonth() === b.getUTCMonth() && now.getUTCDate() < b.getUTCDate());
  return now.getUTCFullYear() - b.getUTCFullYear() - (before ? 1 : 0);
}

/** The details printed on the ID card. Each can be left empty, except that a name, once given, stays. */
export const setDetails = createServerFn({ method: "POST" })
  .inputValidator((d: Token & { name: string; dateOfBirth: string; sex: string; city: string }) => d)
  .handler(async ({ data }) => {
    const { user, member } = await requireMember(data.token);
    const born = (data.dateOfBirth ?? "").trim() || null;
    if (born) {
      const real = /^\d{4}-\d{2}-\d{2}$/.test(born) && !Number.isNaN(Date.parse(born)) && new Date(born).toISOString().slice(0, 10) === born;
      if (!real || ageOn(born) < 13 || ageOn(born) > 120) throw new Error("Enter your real date of birth. Members are 13 or older.");
    }
    const sex = data.sex === "Female" || data.sex === "Male" ? data.sex : null;
    const city = (data.city ?? "").replace(/\s+/g, " ").trim().slice(0, 40) || null;
    const name = (data.name ?? "").replace(/\s+/g, " ").trim();
    if (name && (name.length < 2 || name.length > 60)) throw new Error("Write your name in 2 to 60 characters.");
    if (name) must(await db().from("profiles").upsert({ id: user.id, full_name: name }, { onConflict: "id" }));
    must(await db().from("kore_members").update({ date_of_birth: born, sex, city }).eq("user_id", user.id));
    await audit(user.id, "details.set", member.kore_id);
    return { ok: true };
  });

// --- Phone --------------------------------------------------------------------

function readPhone(input: string) {
  let n = input.replace(/[^\d+]/g, "");
  if (n.startsWith("00")) n = "+" + n.slice(2);
  if (/^0\d{10}$/.test(n)) n = "+234" + n.slice(1);
  if (/^234\d{10}$/.test(n)) n = "+" + n;
  if (!/^\+[1-9]\d{8,14}$/.test(n)) throw new Error("Enter your phone number with its country code, for example +234 801 234 5678.");
  return n;
}
const sixDigits = () => String(Buffer.from(random(4)).readUInt32BE() % 1_000_000).padStart(6, "0");

/**
 * With a WhatsApp account connected, KORE sends a code to the phone. Without
 * one it works the other way round: the customer sends the code from that phone
 * and the desk confirms it, so the customer can never confirm a number they do
 * not hold. The two codes are stored differently for that reason.
 */
export const startPhone = createServerFn({ method: "POST" })
  .inputValidator((d: Token & { phone: string }) => d)
  .handler(async ({ data }) => {
    const { user, member } = await requireMember(data.token);
    if (member.phone_confirmed_at) await requireFresh(data.token);
    const phone = readPhone(data.phone);
    if (!(await allow(`phone:user:${user.id}`, 5, 3600)) || !(await allow(`phone:number:${phone}`, 5, 86400))) {
      throw new Error("Too many codes asked for. Try again in an hour.");
    }
    const code = sixDigits();
    const sent = whatsappReady();
    must(await db().from("kore_members").update({
      phone, phone_confirmed_at: null,
      phone_code_hash: hashOf(sent ? "otp-sent" : "otp-desk", `${user.id}:${phone}:${code}`),
      phone_code_expires_at: new Date(Date.now() + (sent ? 15 * 60_000 : 2 * DAY)).toISOString(),
    }).eq("user_id", user.id));
    if (sent) {
      await sendCode(phone, `${code} is your KORE code. It works for 15 minutes. KORE will never ask you for it.`);
      return { mode: "sent" as const, phone };
    }
    const text = `KORE ID ${member.kore_id}\nPhone code ${code}`;
    const who = (await personOf(user.id)).name ?? user.email ?? "A customer";
    await tellHouse(`confirm ${who}'s phone`, [
      `${who} (KORE ID ${member.kore_id}) wants ${phone} confirmed.`,
      `Look in WhatsApp for a message from ${phone} with the code ${code}.`,
      `If it is there, open this and press Confirm:\n${houseSite()}/confirm-phone#${phoneLink(user.id, hashOf("otp-desk", `${user.id}:${phone}:${code}`))}`,
      "No message from that number? Do nothing.",
    ].join("\n\n"));
    return { mode: "desk" as const, phone, code, link: `https://wa.me/${HOUSE_WHATSAPP}?text=${encodeURIComponent(text)}` };
  });

export const confirmPhone = createServerFn({ method: "POST" })
  .inputValidator((d: Token & { code: string }) => d)
  .handler(async ({ data }) => {
    const { user, member } = await requireMember(data.token);
    if (!(await allow(`otp:${user.id}`, 5, 900))) throw new Error("Too many tries. Ask for a new code in 15 minutes.");
    const good = member.phone && member.phone_code_hash && member.phone_code_expires_at && Date.parse(member.phone_code_expires_at) > Date.now()
      && same(member.phone_code_hash, hashOf("otp-sent", `${user.id}:${member.phone}:${data.code.replace(/\D/g, "")}`));
    if (!good) throw new Error("That code is not right, or it has run out.");
    await phoneConfirmed(user.id, member.phone!, user.id);
    return { ok: true };
  });

async function phoneConfirmed(userId: string, phone: string, actor: string) {
  must(await db().from("kore_members").update({ phone_confirmed_at: new Date().toISOString(), phone_code_hash: null, phone_code_expires_at: null }).eq("user_id", userId));
  await audit(actor, "phone.confirmed", userId);
  const { data: u } = await db().auth.admin.getUserById(userId);
  await checkDuplicates({ id: userId, email: u?.user?.email }, phone);
}

// The address in mail to the house. Never taken from the request, which anyone can forge.
function houseSite() {
  const env = process.env.VITE_PUBLIC_SITE_URL?.replace(/\/$/, "");
  return env && !env.includes("kore-umber-eta") ? env : "https://our-kore.vercel.app";
}

/** Only the house is sent this. It dies with the code it was made for. */
const phoneLink = (userId: string, codeHash: string) => `${userId}.${hashOf("phone-link", `${userId}:${codeHash}`)}`;

async function fromPhoneLink(token: string) {
  const { ip } = visitor();
  if (!(await allow(`phone-link:ip:${ip}`, 30, 900))) throw new Error("Too many tries from here. Wait 15 minutes.");
  const [userId, proof] = String(token ?? "").split(".");
  if (!/^[0-9a-f-]{36}$/i.test(userId ?? "") || !proof) return null;
  const { data: m } = await db().from("kore_members").select("*").eq("user_id", userId).maybeSingle();
  if (!m?.phone || !m.phone_code_hash || m.phone_confirmed_at || Date.parse(m.phone_code_expires_at) < Date.now()) return null;
  return same(`${userId}.${proof}`, phoneLink(userId, m.phone_code_hash)) ? m : null;
}

export const readPhoneLink = createServerFn({ method: "POST" })
  .inputValidator((d: { link: string }) => d)
  .handler(async ({ data }) => {
    const m = await fromPhoneLink(data.link);
    return m ? { name: (await personOf(m.user_id)).name, koreId: m.kore_id as string, phone: m.phone as string } : null;
  });

export const confirmPhoneLink = createServerFn({ method: "POST" })
  .inputValidator((d: { link: string }) => d)
  .handler(async ({ data }) => {
    const m = await fromPhoneLink(data.link);
    if (!m) throw new Error("This link has already been used, or its code has run out.");
    await phoneConfirmed(m.user_id, m.phone, "house:email-link");
    return { ok: true };
  });

/** The same, from the list on the desk. */
export const adminConfirmPhone = createServerFn({ method: "POST" })
  .inputValidator((d: Token & { userId: string }) => d)
  .handler(async ({ data }) => {
    const { requireAdminUser } = await import("@/lib/desk.server");
    const admin = await requireAdminUser(data.token);
    const { data: m } = await db().from("kore_members").select("*").eq("user_id", data.userId).maybeSingle();
    if (!m?.phone || m.phone_confirmed_at) throw new Error("That phone is not waiting to be confirmed.");
    await phoneConfirmed(m.user_id, m.phone, `admin:${admin.email}`);
    return { koreId: m.kore_id as string };
  });

// --- PIN, card and phones -------------------------------------------------------

export const setPin = createServerFn({ method: "POST" })
  .inputValidator((d: Token & { pin: string }) => d)
  .handler(async ({ data }) => {
    const user = await requireFresh(data.token);
    const { member } = await requireMember(data.token);
    if (!/^\d{6}$/.test(data.pin)) throw new Error("Choose a PIN of 6 digits.");
    if (/^(\d)\1{5}$/.test(data.pin) || "01234567890".includes(data.pin) || "09876543210".includes(data.pin)) throw new Error("That PIN is too easy to guess.");
    must(await db().from("kore_members").update({ pin_hash: hashPin(data.pin), pin_set_at: new Date().toISOString() }).eq("user_id", user.id));
    must(await db().rpc("kore_end_card_sessions", { p_user: user.id }));
    await audit(user.id, "pin.set", member.kore_id);
    return { ok: true };
  });

/** The old card stops opening anything at once. The KORE ID stays the same. */
export const replaceCard = createServerFn({ method: "POST" })
  .inputValidator((d: Token) => d)
  .handler(async ({ data }) => {
    const user = await requireFresh(data.token);
    const { member } = await requireMember(data.token);
    must(await db().from("kore_members").update({ card_version: member.card_version + 1 }).eq("user_id", user.id));
    must(await db().rpc("kore_end_card_sessions", { p_user: user.id }));
    await audit(user.id, "card.replaced", member.kore_id, { version: member.card_version + 1 });
    await tell({ userId: user.id, email: user.email }, "Your KORE card was replaced", "Your old card no longer opens your space. If this was not you, message KORE now.", `card:${user.id}:${member.card_version + 1}`);
    return { ok: true };
  });

export const signOutPhone = createServerFn({ method: "POST" })
  .inputValidator((d: Token & { deviceId: string }) => d)
  .handler(async ({ data }) => {
    const { user } = await requireMember(data.token);
    must(await db().rpc("kore_end_card_sessions", { p_user: user.id, p_device: data.deviceId }));
    await audit(user.id, "phone.signed_out", data.deviceId);
    return { ok: true };
  });

export const signOutEverywhere = createServerFn({ method: "POST" })
  .inputValidator((d: Token) => d)
  .handler(async ({ data }) => {
    const { user } = await requireMember(data.token);
    must(await db().rpc("kore_end_card_sessions", { p_user: user.id }));
    must(await db().auth.admin.signOut(data.token, "global"));
    await audit(user.id, "everywhere.signed_out");
    return { ok: true };
  });

const phoneName = () => {
  const ua = getRequestHeader("user-agent") ?? "";
  const what = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android phone" : /Mac/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows computer" : "Phone";
  const how = /Edg\//.test(ua) ? "Edge" : /SamsungBrowser/.test(ua) ? "Samsung Internet" : /CriOS|Chrome/.test(ua) ? "Chrome" : /Firefox|FxiOS/.test(ua) ? "Firefox" : /Safari/.test(ua) ? "Safari" : "";
  return how ? `${what}, ${how}` : what;
};

/**
 * A scanned card. The QR alone never opens a space on a new phone: it asks for
 * the PIN once, then that phone is remembered for 90 days.
 */
export const openWithCard = createServerFn({ method: "POST" })
  .inputValidator((d: { koreId: string; key: string; pin?: string }) => d)
  .handler(async ({ data }) => {
    const { ip } = visitor();
    if (!(await allow(`card:ip:${ip}`, 40, 900))) throw new Error("Too many tries from here. Wait 15 minutes.");
    const id = readKoreId(data.koreId ?? "");
    const { data: m } = id ? await db().from("kore_members").select("*").eq("kore_id", id).maybeSingle() : { data: null };
    if (!m || !same(String(data.key ?? ""), cardKey(m.user_id, m.card_version))) return { step: "invalid" as const };
    if (m.state !== "active") return { step: "hold" as const };
    const { data: u } = await db().auth.admin.getUserById(m.user_id);
    const user = u?.user;
    if (!user?.email || !user.email_confirmed_at || !m.pin_hash) return { step: "setup" as const };
    // The keys to the house never hang on a card.
    if (await isAdmin(user.id, user.email)) return { step: "setup" as const };

    const cookie = getCookie(DEVICE_COOKIE);
    const now = new Date().toISOString();
    let device: any = null;
    if (cookie) {
      const { data: d } = await db().from("kore_devices").select("*").eq("token_hash", hashOf("device", cookie)).eq("user_id", m.user_id)
        .eq("card_version", m.card_version).is("revoked_at", null).gt("expires_at", now).maybeSingle();
      device = d;
    }
    if (!device) {
      if (!data.pin) return { step: "pin" as const };
      if (!(await allow(`pin:${m.user_id}`, 5, 900))) {
        await flag({ kind: "guessing", severity: "act", title: "Someone is guessing a card PIN", detail: `KORE ID ${m.kore_id}. The card is locked for 15 minutes at a time.`, member: m.user_id, dedupe: `pin:${m.user_id}` });
        await tell({ userId: m.user_id, email: user.email }, "Someone tried your KORE card", "The wrong PIN was entered five times. If this was not you, sign in and replace your card.", `pin:${m.user_id}:${now.slice(0, 13)}`);
        throw new Error("Too many wrong PINs. Wait 15 minutes, or sign in with your password.");
      }
      if (!pinMatches(data.pin.replace(/\D/g, ""), m.pin_hash)) return { step: "wrong" as const };
      await db().from("kore_attempts").delete().eq("key", `pin:${m.user_id}`);
      const secret = randomToken();
      device = must(await db().from("kore_devices").insert({ user_id: m.user_id, token_hash: hashOf("device", secret), label: phoneName(), card_version: m.card_version }).select("*").single());
      setCookie(DEVICE_COOKIE, secret, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 90 * 86400 });
      await tell({ userId: m.user_id, email: user.email }, "A new phone opened your KORE space", `${device.label} opened your space with your card and PIN. If this was not you, sign in and choose "Sign out everywhere".`, `device:${device.id}`);
    } else {
      await db().from("kore_devices").update({ last_seen_at: now }).eq("id", device.id);
    }

    const link = must(await db().auth.admin.generateLink({ type: "magiclink", email: user.email }));
    const anon = createClient(KORE_SUPABASE_URL, KORE_SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: opened, error } = await anon.auth.verifyOtp({ token_hash: link.properties.hashed_token, type: "magiclink" });
    if (error || !opened.session) throw new Error("Your space could not be opened. Try again.");
    const claims = JSON.parse(Buffer.from(opened.session.access_token.split(".")[1], "base64url").toString());
    // Recorded before the session is handed over: a card session can never pass for a fresh sign-in.
    must(await db().from("kore_card_sessions").insert({ session_id: claims.session_id, user_id: m.user_id, device_id: device.id }));
    await audit(m.user_id, "card.opened", m.kore_id, { device: device.label });
    return { step: "open" as const, access_token: opened.session.access_token, refresh_token: opened.session.refresh_token };
  });

// --- Measurements ------------------------------------------------------------------

export const getMyFit = createServerFn({ method: "POST" })
  .inputValidator((d: Token) => d)
  .handler(async ({ data }) => {
    const { user } = await requireMember(data.token);
    const { data: rows } = await db().from("fit_profiles").select("version, fit, warnings, created_at").eq("user_id", user.id).order("version", { ascending: false }).limit(20);
    return { versions: (rows ?? []) as { version: number; fit: Fit; warnings: string[]; created_at: string }[] };
  });

export const saveMyFit = createServerFn({ method: "POST" })
  .inputValidator((d: Token & { fit: Fit }) => d)
  .handler(async ({ data }) => {
    const { user, member } = await requireMember(data.token);
    const f = data.fit ?? ({} as Fit);
    const cm = (v: unknown) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Math.round(Number(v) * 10) / 10);
    const fit: Fit = {
      size: ["XS", "S", "M", "L", "XL", "XXL"].includes(f.size) ? f.size : "M",
      chest: cm(f.chest), waist: cm(f.waist), hips: cm(f.hips), inseam: cm(f.inseam), shoulder: cm(f.shoulder), height: cm(f.height),
      notes: String(f.notes ?? "").slice(0, 1000),
    };
    const { data: last } = await db().from("fit_profiles").select("fit").eq("user_id", user.id).order("version", { ascending: false }).limit(1).maybeSingle();
    const warnings = fitWarnings(fit, last?.fit ?? null);
    const version = must<number>(await db().rpc("kore_save_fit", { p_user: user.id, p_fit: fit, p_warnings: warnings }));
    await db().from("profiles").upsert({
      id: user.id, fit_size: fit.size, fit_chest: fit.chest, fit_waist: fit.waist, fit_hips: fit.hips, fit_inseam: fit.inseam,
      fit_shoulder: fit.shoulder, fit_height: fit.height, fit_notes: fit.notes,
    }, { onConflict: "id" });
    if (warnings.length) {
      await flag({ kind: "fit", title: "Measurements to check before cutting", detail: `KORE ID ${member.kore_id}, version ${version}. ${warnings.join(" ")}`, member: user.id, dedupe: `fit:${user.id}` });
    }
    return { version, warnings };
  });

// --- Orders ---------------------------------------------------------------------------

export const getMyOrders = createServerFn({ method: "POST" })
  .inputValidator((d: Token) => d)
  .handler(async ({ data }) => {
    const { user } = await requireMember(data.token);
    const { data: rows } = await db().from("orders")
      .select("id, receipt_no, items, total_amount, currency, status, created_at, courier, tracking, fit_version, shipping_method, registry_status, member_pieces(id, serial, edition_number, edition_total, status, colorway, piece_name)")
      .eq("user_id", user.id).order("created_at", { ascending: false }).limit(100);
    return { orders: (rows ?? []) as any[] };
  });

// --- Requests (only used while the house gives pieces by invitation) --------------------

export const getReleaseMode = createServerFn({ method: "POST" })
  .inputValidator((d: { token?: string | null; slug?: string }) => d)
  .handler(async ({ data }) => {
    const { data: rule } = await db().from("site_settings").select("value").eq("key", "releases").maybeSingle();
    if (rule?.value?.mode !== "invite") return { mode: "open" as const, requests: [] };
    const { userFromToken } = await import("@/lib/registry.server");
    const user = data.token ? await userFromToken(data.token) : null;
    const { data: rows } = user
      ? await db().from("piece_requests").select("colorway, status, invited_until").eq("user_id", user.id).eq("product_slug", data.slug ?? "")
      : { data: [] };
    return { mode: "invite" as const, requests: (rows ?? []) as { colorway: string; status: string; invited_until: string | null }[] };
  });

export const requestPiece = createServerFn({ method: "POST" })
  .inputValidator((d: Token & { slug: string; colorway: string; note?: string }) => d)
  .handler(async ({ data }) => {
    const { user, member } = await requireMember(data.token);
    if (!user.email_confirmed_at) throw new Error("Confirm your email first. The link is in your inbox.");
    const { loadCatalogue } = await import("@/lib/catalog.server");
    const p = (await loadCatalogue(await tierOf(user.id))).find((x) => x.slug === data.slug);
    if (!p || !p.colorways.some((c) => c.name === data.colorway)) throw new Error("This piece is not on release.");
    const { error } = await db().from("piece_requests").insert({ user_id: user.id, product_slug: p.slug, colorway: data.colorway, note: data.note?.slice(0, 500) || null });
    if (error?.code === "23505") throw new Error("Your request is already with the house.");
    if (error) throw new Error(error.message);
    await audit(user.id, "piece.requested", member.kore_id, { slug: p.slug, colorway: data.colorway });
    return { ok: true };
  });

// --- Your data -----------------------------------------------------------------------------

export const exportMe = createServerFn({ method: "POST" })
  .inputValidator((d: Token) => d)
  .handler(async ({ data }) => {
    const user = await requireFresh(data.token);
    const m = await memberOf(user.id);
    const mine = async (table: string, columns = "*", column = "user_id") => (await db().from(table).select(columns).eq(column, user.id)).data ?? [];
    const file = {
      made_at: new Date().toISOString(),
      account: { email: user.email, email_confirmed_at: user.email_confirmed_at, created_at: user.created_at },
      member: { kore_id: m.kore_id, username: m.username, phone: m.phone, phone_confirmed_at: m.phone_confirmed_at, show_public: m.show_public, date_of_birth: m.date_of_birth, sex: m.sex, city: m.city, created_at: m.created_at },
      profile: await mine("profiles", "*", "id"),
      membership: await mine("subscriptions"),
      measurements: await mine("fit_profiles", "version, fit, warnings, created_at"),
      orders: await mine("orders"),
      pieces: await mine("member_pieces", "serial, piece_name, colorway, edition_number, edition_total, size, status, build_count, assigned_at"),
      ownership: await mine("ownership_history", "piece_id, via, price_ngn, from_at, to_at"),
      transfers: await mine("transfer_requests", "piece_id, to_email, kind, price_ngn, note, status, created_at", "from_user"),
      rebuilds: await mine("rebuild_requests", "piece_id, description, status, created_at"),
      reports: await mine("piece_reports", "piece_id, kind, detail, status, created_at"),
      quality_reports: await mine("quality_reports", "piece_id, description, status, answer, created_at"),
      requests: await mine("piece_requests", "product_slug, colorway, note, status, created_at"),
      heirs: await mine("piece_heirs", "piece_id, heir_name, heir_email, note, created_at"),
      phones: await mine("kore_devices", "label, created_at, last_seen_at, revoked_at"),
      messages: await mine("kore_messages", "channel, subject, body, status, created_at"),
      activity: (await db().from("kore_audit").select("at, action, detail").eq("actor", user.id).order("id")).data ?? [],
    };
    await audit(user.id, "data.downloaded", m.kore_id);
    return { file: JSON.stringify(file, null, 2) };
  });

/** Closes the account. Pieces keep their number and history, without a name on them. */
export const closeAccount = createServerFn({ method: "POST" })
  .inputValidator((d: Token & { koreId: string }) => d)
  .handler(async ({ data }) => {
    const user = await requireFresh(data.token);
    const { member } = await requireMember(data.token);
    if (await isAdmin(user.id, user.email)) throw new Error("A house account cannot be closed here.");
    if (readKoreId(data.koreId) !== member.kore_id) throw new Error("Type your KORE ID exactly to close your account.");
    const { data: pieces } = await db().from("member_pieces").select("id, serial, code_version").eq("user_id", user.id);
    must(await db().rpc("kore_release_member", { p_user: user.id }));
    // A new code for each piece, so whoever holds it next can bring it back into the registry.
    const codes: { serial: string; code: string }[] = [];
    for (const p of pieces ?? []) {
      const version = p.code_version + 1;
      const code = pieceCode(p.id, version);
      must(await db().from("member_pieces").update({ code_version: version, code_hash: codeHashes(code)[0] }).eq("id", p.id));
      must(await db().from("piece_events").insert({ piece_id: p.id, kind: "released", note: "Its owner left the registry. The piece keeps its number.", actor: "owner", public: false }));
      await sealHistory(p.id);
      codes.push({ serial: p.serial, code });
    }
    for (const bucket of ["care", "avatars"]) {
      const { data: files } = await db().storage.from(bucket).list(user.id, { limit: 1000 });
      if (files?.length) await db().storage.from(bucket).remove(files.map((f: { name: string }) => `${user.id}/${f.name}`));
    }
    await db().from("profiles").delete().eq("id", user.id);
    // Messages KORE wrote before they had an account carry only the address.
    await db().from("kore_messages").delete().eq("recipient", user.email!);
    if (member.phone) await db().from("kore_messages").delete().eq("recipient", member.phone);
    must(await db().auth.admin.deleteUser(user.id));
    await audit("system", "account.closed", member.kore_id, { pieces: codes.length });
    return { codes };
  });

// --- A card being checked -----------------------------------------------------

/**
 * What the fingerprint on a card opens (by its chip, or a tap on screen). Anyone holding the card may see that it
 * is real and whose it is, which is what the card already shows. Pieces are
 * never listed here: only the card's sign-in code leads to them.
 */
export const readCard = createServerFn({ method: "POST" })
  .inputValidator((d: { koreId: string; proof: string; token?: string | null }) => d)
  .handler(async ({ data }) => {
    const { ip } = visitor();
    if (!(await allow(`proof:ip:${ip}`, 60, 900))) throw new Error("Too many tries from here. Wait 15 minutes.");
    // The link names the account, not the KORE ID. Older links still carry the ID.
    const [column, id] = /^[0-9a-f-]{36}$/i.test(data.koreId ?? "") ? ["user_id", data.koreId] : ["kore_id", readKoreId(data.koreId ?? "")];
    const { data: m } = id && passportReady() ? await db().from("kore_members").select("*").eq(column, id).maybeSingle() : { data: null };
    if (!m || !same(String(data.proof ?? ""), cardProof(m.user_id, m.card_version))) return { found: false as const };
    const viewer = data.token ? (await db().auth.getUser(data.token)).data.user : null;
    const mine = viewer?.id === m.user_id;
    const house = !!viewer && !mine && (await isAdmin(viewer.id, viewer.email));
    const [person, tier] = await Promise.all([personOf(m.user_id), tierOf(m.user_id)]);
    return {
      found: true as const,
      mine,
      active: m.state === "active",
      koreId: mine || house ? (m.kore_id as string) : null,
      name: person.name ?? (m.username ? `@${m.username}` : "KORE member"),
      avatar: person.avatar,
      membership: tier ? tier[0].toUpperCase() + tier.slice(1) : "Member",
      since: m.created_at as string,
      colour: (m.passport_colour ?? null) as PresetName | null,
    };
  });
