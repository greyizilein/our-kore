import { createServerFn } from "@tanstack/react-start";
import { readKoreId } from "@/lib/kore-id";
import { requireAdminUser, syncOrders } from "@/lib/desk.server";
import {
  allow, audit, db, flag, memberOf, must, personOf, photoLinks, requireFresh, requireMember, requireReady, saveCarePhotos, visitor,
} from "@/lib/members.server";
import { tell } from "@/lib/messages.server";
import { codeHashes, liveCode, liveMatches, passportReady, pieceCode, signRecord } from "@/lib/passport.server";
import { attachPiecesByEmail, checkHistory, initials, isAdmin, logEvent, sealHistory, sealNew, userFromToken } from "@/lib/registry.server";

// ---------------------------------------------------------------------------
// Shared shapes
// ---------------------------------------------------------------------------

export type PieceStatus =
  | "available"
  | "assigned"
  | "in_atelier"
  | "made"
  | "verified"
  | "dispatched"
  | "owned"
  | "rebuilding"
  | "transfer_pending"
  | "out_of_circulation";

export const STATUS_LABEL: Record<PieceStatus, string> = {
  available: "Not yet sold",
  assigned: "Reserved for its owner",
  in_atelier: "Being made",
  made: "Made, awaiting checks",
  verified: "Checked and sealed",
  dispatched: "On its way",
  owned: "With its owner",
  rebuilding: "Being rebuilt",
  transfer_pending: "Changing hands",
  out_of_circulation: "Out of circulation",
};

/** The order a piece moves through after it is sold. */
export const LIFE_STEPS: PieceStatus[] = ["assigned", "in_atelier", "made", "verified", "dispatched", "owned"];

const PUBLIC_EVENT_KINDS = [
  "minted",
  "sold",
  "in_atelier",
  "made",
  "verified",
  "dispatched",
  "delivered",
  "claimed",
  "rebuild_requested",
  "rebuilt",
  "transferred",
  "retired",
  "reported_lost",
  "recovered",
];

async function editionCounts(editionId: string | null) {
  if (!editionId) return null;
  const { data } = await db().from("edition_counts").select("*").eq("edition_id", editionId).maybeSingle();
  return (data as { total: number; owned: number; unsold: number; retired: number } | null) ?? null;
}

// ---------------------------------------------------------------------------
// Public: the piece record a QR code opens
// ---------------------------------------------------------------------------

/** Offers nobody answered in time are closed, and the piece goes back to normal. */
async function closeExpired(pieceId?: string) {
  let q = db().from("transfer_requests").select("id, piece_id").in("status", ["offered", "accepted"]).lt("expires_at", new Date().toISOString());
  if (pieceId) q = q.eq("piece_id", pieceId);
  const { data } = await q;
  for (const t of data ?? []) {
    const { data: won } = await db().from("transfer_requests").update({ status: "expired", decided_at: new Date().toISOString() }).eq("id", t.id).in("status", ["offered", "accepted"]).select("id");
    if (won?.length) await db().from("member_pieces").update({ status: "owned" }).eq("id", t.piece_id).eq("status", "transfer_pending");
  }
}

export const getPassport = createServerFn({ method: "POST" })
  .inputValidator((d: { ref: string; authToken?: string | null; live?: string | null }) => d)
  .handler(async ({ data }) => {
    const ref = (data.ref || "").trim();
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(ref)) return { found: false as const };
    const { ip, country } = visitor();
    if (!(await allow(`passport:${ip}`, 120, 600))) throw new Error("Too many scans from here. Wait a few minutes.");
    const { data: p } = await db().from("member_pieces").select("*").eq("public_token", ref).maybeSingle();
    if (!p) return { found: false as const };

    const viewer = await userFromToken(data.authToken);
    const isOwner = !!viewer && viewer.id === p.user_id;
    const house = viewer ? await isAdmin(viewer.id, viewer.email) : false;
    const live: "ok" | "expired" | null = data.live ? (passportReady() && !p.frozen_at && liveMatches(p, data.live) ? "ok" : "expired") : null;

    if (!house) await watchScan(p, viewer?.id ?? null, isOwner, live === "ok", ip, country);

    const history = await checkHistory(p.id);
    if (passportReady() && !history.ok) {
      await flag({ kind: "history", severity: "act", title: "A piece's history does not check out", detail: `${p.serial}. An entry was changed, or was added without KORE's signature.`, piece: p.id, dedupe: `history:${p.id}` });
    }
    const status = p.status as PieceStatus;
    const record = passportReady()
      ? signRecord({ t: "passport", iss: "KORE", serial: p.serial, number: p.edition_number, of: p.edition_total, status, held: !!p.frozen_at, seal: history.head, entries: history.entries, live: live === "ok", iat: Math.floor(Date.now() / 1000) })
      : null;

    // What a stranger sees: that it is genuine, its number and its status.
    // The owner's picture and username appear only when the owner says so.
    let owner: { avatar: string | null; username: string | null } | null = null;
    const m = p.user_id ? await memberOf(p.user_id) : null;
    if (m?.show_public && m.username) owner = { avatar: (await personOf(p.user_id)).avatar, username: m.username };

    const base = {
      found: true as const,
      serial: p.serial as string,
      number: (p.edition_number as string) || "",
      total: (p.edition_total as number) ?? null,
      status,
      held: !!p.frozen_at,
      sealed: history.ok,
      entries: history.entries,
      seal: history.head,
      record,
      live,
      owner,
      colour: (m?.passport_colour ?? null) as string | null,
    };
    // Someone the owner is showing it to now also sees the history. The rest stays private.
    const full = isOwner || house;
    if (!full && live !== "ok") return { ...base, view: "public" as const };

    const [{ data: events }, { data: owners }] = await Promise.all([
      db().from("piece_events").select("kind, note, created_at, hash").eq("piece_id", p.id).eq("public", true).in("kind", PUBLIC_EVENT_KINDS).order("seq"),
      db().from("ownership_history").select("user_id, email, display_name, initials, via, from_at, to_at, price_ngn").eq("piece_id", p.id).order("from_at"),
    ]);
    const lineage = [];
    for (const [i, o] of (owners ?? []).entries()) {
      const person = o.user_id ? await personOf(o.user_id) : null;
      lineage.push({
        n: i + 1,
        who: o.initials || initials(person?.name || o.display_name, o.email ?? person?.email),
        via: o.via as string,
        since: o.from_at as string,
        until: (o.to_at as string | null) ?? null,
      });
    }
    const shown = { ...base, name: p.piece_name as string, colorway: p.colorway as string | null, events: events as { kind: string; note: string | null; created_at: string; hash: string }[], lineage, buildCount: (p.build_count as number) ?? 1 };
    if (!full) return { ...shown, view: "live" as const };

    const me = p.user_id ? await personOf(p.user_id) : null;
    const mine = (owners ?? []).find((o: any) => !o.to_at);
    return {
      ...shown,
      view: isOwner ? ("owner" as const) : ("house" as const),
      pieceId: p.id as string,
      token: p.public_token as string,
      holder: m ? { avatar: me?.avatar ?? null, name: me?.name ?? null, username: m.username, koreId: m.kore_id, since: (mine?.from_at ?? p.claimed_at) as string | null } : null,
      size: p.size as string | null,
      material: p.material as string | null,
      composition: p.fabric_composition as string | null,
      care: p.care_instructions as string | null,
      made: p.production_date as string | null,
      collection: p.collection as string | null,
      paid: (mine?.price_ngn ?? null) as number | null,
      scans: (p.scan_count as number) ?? 0,
      edition: await editionCounts(p.edition_id),
    };
  });

/** Counts the scan and raises an alert when it looks like a copied code. */
async function watchScan(p: any, viewer: string | null, isOwner: boolean, live: boolean, ip: string, country: string | null) {
  const { data } = await db().rpc("kore_log_scan", { p_piece: p.id, p_viewer: viewer, p_owner: isOwner, p_ip_hash: ip, p_country: country, p_live: live }).maybeSingle();
  if (isOwner) return;
  if (p.frozen_at) {
    await flag({ kind: "frozen", severity: "act", title: "A lost or stolen piece was scanned", detail: `${p.serial}${country ? `, from ${country}` : ""}.`, piece: p.id, dedupe: `frozen-scan:${p.id}` });
    if (p.user_id) {
      const { data: u } = await db().auth.admin.getUserById(p.user_id);
      await tell({ userId: p.user_id, email: u?.user?.email }, "Your missing piece was scanned", `${p.serial} was scanned today${country ? ` in ${country}` : ""}. KORE has been told.`, `frozen-scan:${p.id}:${new Date().toISOString().slice(0, 10)}`);
    }
    return;
  }
  if (p.status === "available") {
    await flag({ kind: "scan", title: "A number that is not sold yet was scanned", detail: p.serial, piece: p.id, dedupe: `unsold-scan:${p.id}` });
  }
  if ((data?.scans_24h ?? 0) > 20 || (data?.places_7d ?? 0) > 3) {
    await flag({ kind: "copy", severity: "act", title: "This QR code may have been copied", detail: `${p.serial}: ${data.scans_24h} scans by strangers in a day, ${data.places_7d} countries in a week.`, piece: p.id, dedupe: `copy:${p.id}` });
  }
}

/** Typed check: a serial number, and the 8 digits on the seller's screen right now. */
export const checkPiece = createServerFn({ method: "POST" })
  .inputValidator((d: { serial: string; digits?: string }) => d)
  .handler(async ({ data }) => {
    const { ip, country } = visitor();
    if (!(await allow(`check:${ip}`, 20, 600))) throw new Error("Too many checks from here. Wait ten minutes.");
    const serial = (data.serial || "").trim().toUpperCase();
    const { data: p } = /^KORE-[A-Z0-9-]{3,40}$/.test(serial) ? await db().from("member_pieces").select("*").eq("serial", serial).maybeSingle() : { data: null };
    if (!p) return { result: "unknown" as const };
    const facts = { serial: p.serial as string, number: p.edition_number as string, total: p.edition_total as number, status: p.status as PieceStatus };
    if (p.frozen_at) {
      await watchScan(p, null, false, false, ip, country);
      return { result: "held" as const, ...facts };
    }
    const digits = (data.digits ?? "").replace(/\D/g, "");
    if (!digits) return { result: "exists" as const, ...facts };
    // Limited per piece too, so the digits cannot be guessed from many places.
    if (!(await allow(`check:piece:${p.id}`, 30, 600))) throw new Error("Too many checks on this piece. Wait ten minutes.");
    const ok = digits.length === 8 && passportReady() && liveMatches(p, digits);
    await watchScan(p, null, false, ok, ip, country);
    return { result: ok ? ("owner" as const) : ("wrong" as const), ...facts };
  });

// ---------------------------------------------------------------------------
// Owner: my pieces, live code, passing on, care
// ---------------------------------------------------------------------------

export const getMyPieces = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string }) => d)
  .handler(async ({ data }) => {
    const { user, member, ready } = await requireMember(data.token);
    const linked = await attachPiecesByEmail(user.id, user.email, !!user.email_confirmed_at);
    await closeExpired();

    const { data: rows } = await db().from("member_pieces").select("*").eq("user_id", user.id).order("assigned_at", { ascending: false, nullsFirst: false });
    const pieces = (rows ?? []) as any[];
    const ids = pieces.map((p) => p.id);
    const none = { data: [] as any[] };
    const [ev, tr, rb, hr, qr, own] = ids.length
      ? await Promise.all([
          db().from("piece_events").select("piece_id, kind, note, created_at").in("piece_id", ids).eq("public", true).order("seq"),
          db().from("transfer_requests").select("id, piece_id, to_shown, to_email, kind, status, expires_at, created_at").in("piece_id", ids).in("status", ["offered", "accepted"]),
          db().from("rebuild_requests").select("id, piece_id, status, description, created_at").in("piece_id", ids).in("status", ["requested", "received", "rebuilding"]),
          db().from("piece_heirs").select("piece_id, heir_name, heir_email").in("piece_id", ids),
          db().from("quality_reports").select("id, piece_id, description, status, answer, created_at").in("piece_id", ids).eq("user_id", user.id).order("created_at", { ascending: false }),
          db().from("ownership_history").select("piece_id, price_ngn, from_at").in("piece_id", ids).is("to_at", null),
        ])
      : [none, none, none, none, none, none];
    const counts: Record<string, any> = {};
    for (const eid of new Set(pieces.map((p) => p.edition_id).filter(Boolean))) counts[eid] = await editionCounts(eid);
    const of = (r: any, id: string) => ((r.data ?? []) as any[]).filter((x) => x.piece_id === id);

    // Pieces other people are offering to this person.
    const { data: offered } = user.email_confirmed_at
      ? await db().from("transfer_requests").select("id, kind, price_ngn, note, status, expires_at, from_user, member_pieces(serial, piece_name, colorway, edition_number, edition_total)")
          .eq("to_email", user.email!.toLowerCase()).in("status", ["offered", "accepted"])
      : none;
    const offers = [];
    for (const o of offered ?? []) {
      const from = o.from_user ? await personOf(o.from_user) : null;
      offers.push({ ...o, from_user: undefined, from: from ? from.name || initials(null, from.email) : "KORE" });
    }

    return {
      linked,
      ready,
      colour: (member.passport_colour ?? null) as string | null,
      emailConfirmed: !!user.email_confirmed_at,
      offers: offers as any[],
      pieces: pieces.map((p) => ({
        id: p.id as string,
        token: p.public_token as string,
        serial: p.serial as string,
        name: p.piece_name as string,
        number: p.edition_number as string,
        total: p.edition_total as number | null,
        colorway: p.colorway as string | null,
        size: p.size as string | null,
        status: p.status as PieceStatus,
        held: (p.frozen_reason ?? (p.frozen_at ? "held" : null)) as string | null,
        buildCount: (p.build_count as number) ?? 1,
        scans: (p.scan_count as number) ?? 0,
        orderId: p.order_id as string | null,
        edition: p.edition_id ? counts[p.edition_id] : null,
        paid: (of(own, p.id)[0]?.price_ngn ?? null) as number | null,
        since: (of(own, p.id)[0]?.from_at ?? p.assigned_at) as string | null,
        events: of(ev, p.id),
        transfer: of(tr, p.id)[0] ?? null,
        rebuild: of(rb, p.id)[0] ?? null,
        heir: of(hr, p.id)[0] ?? null,
        reports: of(qr, p.id),
      })),
    };
  });

async function ownPiece(userId: string, pieceId: string) {
  const { data: p } = await db().from("member_pieces").select("*").eq("id", pieceId).maybeSingle();
  if (!p || p.user_id !== userId) throw new Error("This piece is not registered to you.");
  return p;
}

/** The code on the owner's screen. It is made on the server and lasts 30 seconds. */
export const getLiveCode = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string; pieceId: string }) => d)
  .handler(async ({ data }) => {
    const { user } = await requireMember(data.token);
    const p = await ownPiece(user.id, data.pieceId);
    if (p.frozen_at) throw new Error("This piece is on hold, so it has no live code.");
    const c = liveCode(p);
    return { path: `/p/${p.public_token}?live=${c.link}`, digits: c.digits, leftMs: c.expiresAt - Date.now(), serial: p.serial as string };
  });

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
type Kind = "sale" | "gift" | "inheritance";

async function openOffer(p: any, to: string, kind: Kind, price: number | null, note: string, startedBy: string) {
  let email = to.trim().toLowerCase();
  let toUser: string | null = null;
  const id = readKoreId(to);
  if (id) {
    const { data: m } = await db().from("kore_members").select("user_id").eq("kore_id", id).maybeSingle();
    if (!m) throw new Error("No one has that KORE ID.");
    toUser = m.user_id;
    const { data: u } = await db().auth.admin.getUserById(m.user_id);
    email = (u?.user?.email ?? "").toLowerCase();
  }
  if (!EMAIL_RE.test(email)) throw new Error("Enter the new owner's email or KORE ID.");
  if (p.user_id && (await db().rpc("kore_user_by_email", { p_email: email })).data === p.user_id) throw new Error("This piece is already theirs.");
  if (p.frozen_at) throw new Error("This piece is on hold and cannot change hands.");
  if (p.status !== "owned") throw new Error("A piece can change hands once it is with you and not being rebuilt.");
  const { data: rb } = await db().from("rebuild_requests").select("id").eq("piece_id", p.id).in("status", ["requested", "received", "rebuilding"]).limit(1);
  if (rb?.length) throw new Error("This piece has a rebuild open. Finish that first.");
  // The status is the lock: only one request can take it.
  const { data: won } = await db().from("member_pieces").update({ status: "transfer_pending" }).eq("id", p.id).eq("status", "owned").select("id");
  if (!won?.length) throw new Error("This piece is already changing hands.");
  const { data: t, error } = await db().from("transfer_requests").insert({
    piece_id: p.id, from_user: p.user_id, to_email: email, to_user: toUser, to_shown: id ?? email, kind,
    price_ngn: kind === "sale" ? price : null, note: note.slice(0, 500) || null, status: "offered", started_by: startedBy,
  }).select("id").single();
  if (error) {
    await db().from("member_pieces").update({ status: "owned" }).eq("id", p.id);
    throw new Error(error.code === "23505" ? "This piece is already changing hands." : error.message);
  }
  await logEvent(p.id, "transfer_requested", "Offered to a new owner.", startedBy, false);
  await tell({ email }, "A KORE piece is waiting for you", `${p.serial} is being passed to you. Sign in or create your KORE space with this email, then open My pieces to accept it. The offer lasts 14 days.`, `offer:${t.id}`);
  return t.id as string;
}

export const requestTransfer = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string; pieceId: string; to: string; kind: Kind; priceNgn?: number | null; note?: string }) => d)
  .handler(async ({ data }) => {
    const user = await requireFresh(data.token);
    const { member } = await requireReady(data.token);
    const p = await ownPiece(user.id, data.pieceId);
    await closeExpired(p.id);
    if (!["sale", "gift", "inheritance"].includes(data.kind)) throw new Error("Choose sale, gift or inheritance.");
    const price = data.kind === "sale" ? Number(data.priceNgn) : null;
    if (data.kind === "sale" && !(price! > 0 && price! < 1e12)) throw new Error("Enter the price you agreed, in naira.");
    const { data: now } = await db().from("member_pieces").select("*").eq("id", p.id).single();
    const id = await openOffer(now, data.to, data.kind, price, data.note ?? "", "owner");
    await audit(user.id, "transfer.offered", p.id, { kind: data.kind, transfer: id, from: member.kore_id });
    await tell({ userId: user.id, email: user.email }, "You offered a piece to a new owner", `${p.serial} was offered. If this was not you, cancel it in My pieces and message KORE.`, `offered:${id}`);
    return { ok: true };
  });

export const cancelTransfer = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string; pieceId: string }) => d)
  .handler(async ({ data }) => {
    const { user } = await requireMember(data.token);
    const p = await ownPiece(user.id, data.pieceId);
    const { data: hit } = await db().from("transfer_requests").update({ status: "cancelled", decided_at: new Date().toISOString(), decided_by: "owner" })
      .eq("piece_id", p.id).in("status", ["offered", "accepted"]).select("id");
    if (hit?.length) await db().from("member_pieces").update({ status: "owned" }).eq("id", p.id).eq("user_id", user.id).eq("status", "transfer_pending");
    await audit(user.id, "transfer.cancelled", p.id);
    return { ok: true };
  });

export const answerOffer = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string; id: string; accept: boolean }) => d)
  .handler(async ({ data }) => {
    await closeExpired();
    const { user } = data.accept ? await requireReady(data.token) : await requireMember(data.token);
    if (!user.email_confirmed_at) throw new Error("Confirm your email first. The link is in your inbox.");
    if (data.accept) await requireFresh(data.token);
    const change = data.accept
      ? { status: "accepted", accepted_at: new Date().toISOString(), to_user: user.id }
      : { status: "declined", decided_at: new Date().toISOString(), decided_by: "new owner" };
    const { data: hit } = await db().from("transfer_requests").update(change).eq("id", data.id).eq("status", "offered").eq("to_email", user.email!.toLowerCase()).select("id, piece_id, from_user, kind");
    const t = hit?.[0];
    if (!t) throw new Error("This offer is no longer open.");
    if (!data.accept) await db().from("member_pieces").update({ status: "owned" }).eq("id", t.piece_id).eq("status", "transfer_pending");
    await audit(user.id, data.accept ? "transfer.accepted" : "transfer.declined", t.piece_id, { transfer: t.id });
    if (data.accept) {
      await flag({ kind: "transfer", severity: "act", title: "A transfer is waiting for KORE", detail: "Both owners have agreed. Approve or decline it under Transfers.", piece: t.piece_id, member: user.id, dedupe: `transfer:${t.id}` });
    }
    return { ok: true };
  });

export const setHeir = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string; pieceId: string; name?: string; email?: string; note?: string; remove?: boolean }) => d)
  .handler(async ({ data }) => {
    const user = await requireFresh(data.token);
    await requireReady(data.token);
    const p = await ownPiece(user.id, data.pieceId);
    if (data.remove) {
      must(await db().from("piece_heirs").delete().eq("piece_id", p.id));
      await audit(user.id, "heir.removed", p.id);
      return { ok: true };
    }
    const email = (data.email ?? "").trim().toLowerCase();
    const name = (data.name ?? "").trim();
    if (!name || !EMAIL_RE.test(email)) throw new Error("Enter their name and email.");
    if (email === user.email?.toLowerCase()) throw new Error("That is your own email.");
    must(await db().from("piece_heirs").upsert({ piece_id: p.id, user_id: user.id, heir_name: name.slice(0, 120), heir_email: email, note: data.note?.slice(0, 500) || null, created_at: new Date().toISOString() }));
    await audit(user.id, "heir.named", p.id);
    return { ok: true };
  });

export const reportPiece = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string; pieceId: string; kind: "lost" | "stolen" | "found"; detail?: string }) => d)
  .handler(async ({ data }) => {
    const { user } = await requireMember(data.token);
    const p = await ownPiece(user.id, data.pieceId);
    if (data.kind === "found") {
      await requireFresh(data.token);
      const { data: open } = await db().from("piece_reports").update({ status: "found", closed_at: new Date().toISOString() }).eq("piece_id", p.id).eq("status", "open").select("id");
      if (!open?.length) throw new Error("This piece is held by KORE. Message the house.");
      must(await db().from("member_pieces").update({ frozen_at: null, frozen_reason: null }).eq("id", p.id));
      await logEvent(p.id, "recovered", "Back with its owner.", "owner");
      await audit(user.id, "piece.found", p.id);
      return { ok: true };
    }
    if (data.kind !== "lost" && data.kind !== "stolen") throw new Error("Choose lost or stolen.");
    if (p.frozen_at) throw new Error("This piece is already on hold.");
    must(await db().from("member_pieces").update({ frozen_at: new Date().toISOString(), frozen_reason: data.kind, ...(p.status === "transfer_pending" ? { status: "owned" } : {}) }).eq("id", p.id));
    await db().from("transfer_requests").update({ status: "cancelled", decided_at: new Date().toISOString(), decided_by: "owner" }).eq("piece_id", p.id).in("status", ["offered", "accepted"]);
    must(await db().from("piece_reports").insert({ piece_id: p.id, user_id: user.id, kind: data.kind, detail: data.detail?.slice(0, 1000) || null }));
    await logEvent(p.id, "reported_lost", data.kind === "stolen" ? "Reported stolen by its owner." : "Reported lost by its owner.", "owner");
    await audit(user.id, `piece.${data.kind}`, p.id);
    await flag({ kind: "lost", severity: "act", title: `A piece was reported ${data.kind}`, detail: `${p.serial}. It is on hold until its owner has it back.`, piece: p.id, member: user.id, dedupe: `lost:${p.id}:${Date.now()}` });
    return { ok: true };
  });

export const requestRebuild = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string; pieceId: string; description: string; photos?: string[] }) => d)
  .handler(async ({ data }) => {
    const { user } = await requireMember(data.token);
    const p = await ownPiece(user.id, data.pieceId);
    const desc = data.description.trim();
    if (desc.length < 10) throw new Error("Tell us what happened to the piece, in a sentence or two.");
    if (p.status !== "owned" || p.frozen_at) throw new Error("This piece cannot be rebuilt right now.");
    const { data: open } = await db().from("rebuild_requests").select("id").eq("piece_id", p.id).in("status", ["requested", "received", "rebuilding"]).limit(1);
    if (open?.length) throw new Error("A rebuild is already open for this piece.");
    if (!(await allow(`photos:${user.id}`, 10, 86400))) throw new Error("Too many requests today. Message KORE instead.");
    const photos = await saveCarePhotos(user.id, data.photos);
    must(await db().from("rebuild_requests").insert({ piece_id: p.id, user_id: user.id, description: desc.slice(0, 2000), photos }));
    await logEvent(p.id, "rebuild_requested", "Sent back to KORE to be rebuilt under the same number.", "owner");
    await flag({ kind: "rebuild", severity: "act", title: "A rebuild was requested", detail: p.serial, piece: p.id, member: user.id, dedupe: `rebuild:${p.id}:${p.build_count}` });
    return { ok: true };
  });

export const reportQuality = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string; pieceId: string; description: string; photos?: string[] }) => d)
  .handler(async ({ data }) => {
    const { user } = await requireMember(data.token);
    const p = await ownPiece(user.id, data.pieceId);
    const desc = data.description.trim();
    if (desc.length < 10) throw new Error("Tell us what is wrong, in a sentence or two.");
    if (!(await allow(`photos:${user.id}`, 10, 86400))) throw new Error("Too many reports today. Message KORE instead.");
    const photos = await saveCarePhotos(user.id, data.photos);
    const row = must(await db().from("quality_reports").insert({ piece_id: p.id, user_id: user.id, description: desc.slice(0, 2000), photos }).select("id").single());
    await audit(user.id, "quality.reported", p.id);
    await flag({ kind: "quality", severity: "act", title: "A customer reported a problem with a piece", detail: `${p.serial}: ${desc.slice(0, 160)}`, piece: p.id, member: user.id, dedupe: `quality:${row.id}` });
    return { ok: true };
  });

// --- Papers ----------------------------------------------------------------------

export const getPaper = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string; kind: "receipt" | "certificate"; id: string }) => d)
  .handler(async ({ data }) => {
    const { user, member } = await requireMember(data.token);
    const person = await personOf(user.id);
    if (data.kind === "certificate") {
      const p = await ownPiece(user.id, data.id);
      const { data: own } = await db().from("ownership_history").select("from_at, via").eq("piece_id", p.id).is("to_at", null).maybeSingle();
      const h = await checkHistory(p.id);
      return {
        kind: "certificate" as const, name: person.name ?? user.email!, koreId: member.kore_id, serial: p.serial as string, piece: p.piece_name as string, colorway: p.colorway as string | null,
        number: p.edition_number as string, total: p.edition_total as number, since: (own?.from_at ?? p.claimed_at) as string, token: p.public_token as string, seal: h.head, sealed: h.ok,
        signature: passportReady() ? signRecord({ t: "certificate", iss: "KORE", serial: p.serial, owner: member.kore_id, since: own?.from_at ?? null, seal: h.head, iat: Math.floor(Date.now() / 1000) }) : null,
        issued: new Date().toISOString(),
      };
    }
    const { data: o } = await db().from("orders").select("*, member_pieces(serial)").eq("id", data.id).eq("user_id", user.id).maybeSingle();
    if (!o || o.status === "review") throw new Error("This receipt is not ready.");
    return {
      kind: "receipt" as const, name: o.address_json?.full_name || person.name || user.email!, koreId: member.kore_id, no: String(o.receipt_no).padStart(6, "0"),
      date: o.created_at as string, items: o.items as any[], currency: o.currency as string, total: Number(o.total_amount), reference: o.payment_ref as string,
      serials: (o.member_pieces ?? []).map((x: any) => x.serial) as string[], address: o.address_json as Record<string, string>,
    };
  });

// ---------------------------------------------------------------------------
// Admin: editions, the registry, labels, transfers, rebuilds
// ---------------------------------------------------------------------------

export const adminListEditions = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string }) => d)
  .handler(async ({ data }) => {
    await requireAdminUser(data.token);
    const [{ data: eds }, { data: counts }] = await Promise.all([
      db().from("editions").select("*").order("opened_at", { ascending: false }),
      db().from("edition_counts").select("*"),
    ]);
    const byId: Record<string, any> = {};
    for (const c of (counts ?? []) as any[]) byId[c.edition_id] = c;
    return ((eds ?? []) as any[]).map((e) => ({ ...e, counts: byId[e.id] ?? null }));
  });

export const adminOpenEdition = createServerFn({ method: "POST" })
  .inputValidator(
    (d: {
      token: string;
      productSlug: string;
      productNumber: string;
      name: string;
      collection: string;
      colorway: string;
      total: number;
      material?: string;
      colourCode?: string;
      notes?: string;
    }) => d,
  )
  .handler(async ({ data }) => {
    await requireAdminUser(data.token);
    const total = Math.floor(Number(data.total));
    if (!total || total < 1 || total > 10000) throw new Error("An edition holds between 1 and 10,000 pieces.");
    if (!data.colorway.trim() || !data.name.trim()) throw new Error("Name and colourway are required.");
    const { data: id, error } = await db().rpc("kore_open_edition" as any, {
      p_product_slug: data.productSlug.trim(),
      p_product_number: (data.productNumber || "001").trim(),
      p_name: data.name.trim(),
      p_collection: (data.collection || "").trim(),
      p_colorway: data.colorway.trim(),
      p_total: total,
      p_material: data.material?.trim() || null,
      p_notes: data.notes?.trim() || null,
      p_colour_code: data.colourCode?.trim() || null,
    } as any);
    if (error) throw new Error(error.message);
    await sealNew(id as string);
    return { id: id as string };
  });

export const adminListRegistry = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string; editionId?: string; status?: string; q?: string; limit?: number }) => d)
  .handler(async ({ data }) => {
    await requireAdminUser(data.token);
    let q = db()
      .from("member_pieces")
      .select("id, public_token, serial, piece_name, collection, edition_number, edition_total, colorway, size, status, build_count, buyer_email, user_id, order_id, scan_count, assigned_at, edition_id, code_printed_at, tag_checked_at, frozen_reason")
      .order("serial", { ascending: true })
      .limit(Math.min(data.limit ?? 500, 2000));
    if (data.editionId) q = q.eq("edition_id", data.editionId);
    if (data.status) q = q.eq("status", data.status);
    if (data.q) {
      const s = data.q.trim().replace(/[%,]/g, "");
      q = q.or(`serial.ilike.%${s}%,buyer_email.ilike.%${s}%,size.ilike.%${s}%`);
    }
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return (rows ?? []) as any[];
  });

const ADMIN_STATUS_EVENTS: Partial<Record<PieceStatus, string>> = {
  in_atelier: "With the atelier. Cutting has begun.",
  made: "Made by hand and back from the atelier.",
  verified: "Checked against the KORE standard and sealed.",
  dispatched: "Packed in its box and on its way.",
  owned: "Delivered to its owner.",
  out_of_circulation: "Retired from circulation. Its number will never be reissued.",
};

export const adminSetPieceStatus = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string; pieceIds: string[]; status: PieceStatus; note?: string }) => d)
  .handler(async ({ data }) => {
    const admin = await requireAdminUser(data.token);
    if (!(data.status in STATUS_LABEL)) throw new Error("Unknown status.");
    if (data.status === "available") throw new Error("A sold piece cannot be put back on sale.");
    const ids = data.pieceIds.slice(0, 500);
    const { data: rows } = await db().from("member_pieces").select("id, serial, status, order_id, tag_checked_at, frozen_at").in("id", ids);
    for (const p of rows ?? []) {
      if (p.status === "available") throw new Error(`${p.serial} has not been sold, so it cannot move yet.`);
      if (p.status === "transfer_pending" || p.status === "rebuilding") throw new Error(`${p.serial} is changing hands or being rebuilt. Finish that first.`);
      if (p.status === "out_of_circulation") throw new Error(`${p.serial} is retired for good.`);
      if (!LIFE_STEPS.includes(data.status) && data.status !== "out_of_circulation") throw new Error("That step has its own screen.");
      if ((data.status === "dispatched" || data.status === "owned") && p.order_id && !p.tag_checked_at) throw new Error(`Scan the tag of ${p.serial} against its order before it leaves.`);
    }
    const moving = (rows ?? []).filter((p: any) => p.status !== data.status);
    must(await db().from("member_pieces").update({ status: data.status, updated_at: new Date().toISOString() }).in("id", moving.map((p: any) => p.id)));
    const kind = data.status === "owned" ? "delivered" : data.status === "out_of_circulation" ? "retired" : data.status;
    const note = data.note?.trim() || ADMIN_STATUS_EVENTS[data.status] || "Status updated.";
    for (const p of moving) {
      await logEvent(p.id, kind, note, `admin:${admin.email}`);
      await audit(`admin:${admin.email}`, "piece.moved", p.id, { from: p.status, to: data.status });
    }
    await syncOrders(moving.map((p: any) => p.order_id), `admin:${admin.email}`);
    return { ok: true, count: moving.length };
  });

/** The code on a piece's tag, scanned while its order is being packed. */
export const adminCheckTag = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string; receipt: string; scan: string }) => d)
  .handler(async ({ data }) => {
    const admin = await requireAdminUser(data.token);
    const no = Number(data.receipt.replace(/\D/g, ""));
    const { data: o } = no ? await db().from("orders").select("id, receipt_no, status, member_pieces(id, serial, public_token, tag_checked_at)").eq("receipt_no", no).maybeSingle() : { data: null };
    if (!o) throw new Error("No order has that receipt number.");
    const scan = data.scan.trim();
    const token = scan.match(/\/p\/([A-Za-z0-9_-]+)/)?.[1];
    const hit = (o.member_pieces ?? []).find((p: any) => p.public_token === (token ?? scan) || p.serial === scan.toUpperCase());
    if (!hit) {
      await audit(`admin:${admin.email}`, "tag.mismatch", o.id, { scan: scan.slice(0, 120) });
      await flag({ kind: "tag", severity: "act", title: "The wrong piece was about to be sent", detail: `The tag scanned does not belong to order ${o.receipt_no}.`, order: o.id, dedupe: `tag:${o.id}` });
      return { ok: false as const, expected: (o.member_pieces ?? []).map((p: any) => p.serial) as string[] };
    }
    must(await db().from("member_pieces").update({ tag_checked_at: new Date().toISOString() }).eq("id", hit.id));
    await audit(`admin:${admin.email}`, "tag.checked", hit.id, { order: o.id });
    return { ok: true as const, serial: hit.serial as string, left: (o.member_pieces ?? []).filter((p: any) => !p.tag_checked_at && p.id !== hit.id).length };
  });

/** Codes are worked out again for printing; the registry keeps only what recognises them. */
export const adminPrintCodes = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string; pieceIds: string[] }) => d)
  .handler(async ({ data }) => {
    const admin = await requireAdminUser(data.token);
    const { data: rows } = await db().from("member_pieces").select("id, code_version").in("id", data.pieceIds.slice(0, 500));
    const codes: Record<string, string> = {};
    for (const p of rows ?? []) {
      codes[p.id] = pieceCode(p.id, p.code_version);
      must(await db().from("member_pieces").update({ code_hash: codeHashes(codes[p.id])[0], code_printed_at: new Date().toISOString() }).eq("id", p.id));
    }
    await audit(`admin:${admin.email}`, "codes.printed", null, { pieces: Object.keys(codes).length });
    return { codes };
  });

export const adminUpdatePieceDetails = createServerFn({ method: "POST" })
  .inputValidator(
    (d: {
      token: string;
      pieceIds: string[];
      patch: Partial<{
        workshop: string;
        artisan: string;
        material: string;
        fabric_composition: string;
        production_date: string;
        care_instructions: string;
        quality_notes: string;
      }>;
    }) => d,
  )
  .handler(async ({ data }) => {
    await requireAdminUser(data.token);
    const allowed = ["workshop", "artisan", "material", "fabric_composition", "production_date", "care_instructions", "quality_notes"];
    const patch: Record<string, string> = {};
    for (const [k, v] of Object.entries(data.patch)) if (allowed.includes(k) && typeof v === "string") patch[k] = v;
    const { error } = await db().from("member_pieces").update(patch as any).in("id", data.pieceIds.slice(0, 500));
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminListRequests = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string }) => d)
  .handler(async ({ data }) => {
    await requireAdminUser(data.token);
    await closeExpired();
    const piece = "member_pieces(serial, piece_name, colorway, edition_number, edition_total, build_count, buyer_email)";
    const [t, r, q, l] = await Promise.all([
      db().from("transfer_requests").select(`*, ${piece}`).order("created_at", { ascending: false }).limit(200),
      db().from("rebuild_requests").select(`*, ${piece}`).order("created_at", { ascending: false }).limit(200),
      db().from("quality_reports").select(`*, ${piece}`).order("created_at", { ascending: false }).limit(200),
      db().from("piece_reports").select(`*, ${piece}`).order("created_at", { ascending: false }).limit(200),
    ]);
    const withPhotos = async (rows: any[]) => Promise.all(rows.map(async (x) => ({ ...x, links: await photoLinks(x.photos ?? []) })));
    return {
      transfers: (t.data ?? []) as any[],
      rebuilds: await withPhotos(r.data ?? []),
      quality: await withPhotos(q.data ?? []),
      lost: (l.data ?? []) as any[],
    };
  });

export const adminDecideTransfer = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string; id: string; approve: boolean }) => d)
  .handler(async ({ data }) => {
    const admin = await requireAdminUser(data.token);
    const { data: tr } = await db().from("transfer_requests").select("*, member_pieces(serial)").eq("id", data.id).maybeSingle();
    if (!tr || !["offered", "accepted"].includes(tr.status)) throw new Error("This request has already been decided.");
    const actor = `admin:${admin.email}`;
    const { data: seller } = tr.from_user ? await db().auth.admin.getUserById(tr.from_user) : { data: null };
    if (!data.approve) {
      must(await db().from("transfer_requests").update({ status: "rejected", decided_at: new Date().toISOString(), decided_by: admin.email }).eq("id", tr.id).in("status", ["offered", "accepted"]));
      await db().from("member_pieces").update({ status: "owned" }).eq("id", tr.piece_id).eq("status", "transfer_pending");
      await audit(actor, "transfer.rejected", tr.piece_id, { transfer: tr.id });
      await tell({ userId: tr.from_user, email: seller?.user?.email }, "Your transfer was not approved", `KORE did not approve passing on ${tr.member_pieces.serial}. It is still yours. Message KORE to talk about it.`, `transfer:${tr.id}:no`);
      return { ok: true };
    }
    // One step in the database: old owner out, new owner in, old codes dead.
    must(await db().rpc("kore_complete_transfer", { p_transfer: tr.id, p_admin: admin.email }));
    await sealHistory(tr.piece_id);
    await audit(actor, "transfer.approved", tr.piece_id, { transfer: tr.id, kind: tr.kind });
    await db().from("kore_flags").update({ status: "closed", closed_by: admin.email }).eq("dedupe", `transfer:${tr.id}`);
    await tell({ userId: tr.from_user, email: seller?.user?.email }, "Your piece has a new owner", `${tr.member_pieces.serial} has passed on. Your access and codes for it have stopped.`, `transfer:${tr.id}:from`);
    await tell({ userId: tr.to_user, email: tr.to_email }, "The piece is yours", `${tr.member_pieces.serial} is now registered to you. It is now in your passport.`, `transfer:${tr.id}:to`);
    return { ok: true };
  });

/** For an owner who has died: the house starts it, the heir accepts, the house approves. */
export const adminStartInheritance = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string; pieceId: string; to: string; note: string }) => d)
  .handler(async ({ data }) => {
    const admin = await requireAdminUser(data.token);
    if (data.note.trim().length < 10) throw new Error("Write down what proof you were shown.");
    const { data: p } = await db().from("member_pieces").select("*").eq("id", data.pieceId).maybeSingle();
    if (!p?.user_id) throw new Error("This piece has no registered owner.");
    const id = await openOffer(p, data.to, "inheritance", null, data.note, `admin:${admin.email}`);
    await audit(`admin:${admin.email}`, "inheritance.started", p.id, { transfer: id, note: data.note });
    return { ok: true };
  });

export const adminAnswerQuality = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string; id: string; status: "looking" | "answered"; answer?: string }) => d)
  .handler(async ({ data }) => {
    const admin = await requireAdminUser(data.token);
    if (data.status === "answered" && !data.answer?.trim()) throw new Error("Write the answer the customer will read.");
    const r = must(await db().from("quality_reports").update({ status: data.status, ...(data.answer ? { answer: data.answer.trim().slice(0, 2000) } : {}), updated_at: new Date().toISOString() }).eq("id", data.id).select("*, member_pieces(serial)").single());
    await audit(`admin:${admin.email}`, `quality.${data.status}`, r.piece_id, { report: r.id });
    if (data.status === "answered") {
      await db().from("kore_flags").update({ status: "closed", closed_by: admin.email }).eq("dedupe", `quality:${r.id}`);
      const { data: u } = r.user_id ? await db().auth.admin.getUserById(r.user_id) : { data: null };
      await tell({ userId: r.user_id, email: u?.user?.email }, "KORE answered your report", `About ${r.member_pieces.serial}: ${r.answer}`, `quality:${r.id}:${r.updated_at}`);
    }
    return { ok: true };
  });

export const adminUpdateRebuild = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string; id: string; status: "received" | "rebuilding" | "returned" | "declined"; note?: string }) => d)
  .handler(async ({ data }) => {
    const admin = await requireAdminUser(data.token);
    const { data: r } = await db().from("rebuild_requests").select("*").eq("id", data.id).maybeSingle();
    const rr = r as any;
    if (!rr) throw new Error("Request not found.");
    if (["returned", "declined"].includes(rr.status)) throw new Error("This rebuild is already finished.");
    await audit(`admin:${admin.email}`, `rebuild.${data.status}`, rr.piece_id, { request: rr.id });
    await db()
      .from("rebuild_requests")
      .update({ status: data.status, admin_note: data.note ?? rr.admin_note, updated_at: new Date().toISOString() } as any)
      .eq("id", rr.id);
    const actor = `admin:${admin.email}`;
    if (data.status === "received" || data.status === "rebuilding") {
      await db().from("member_pieces").update({ status: "rebuilding" } as any).eq("id", rr.piece_id);
      if (data.status === "rebuilding") await logEvent(rr.piece_id, "in_atelier", "Back at the atelier, being rebuilt from new.", actor);
    } else if (data.status === "returned") {
      const { data: p } = await db().from("member_pieces").select("build_count").eq("id", rr.piece_id).maybeSingle();
      const n = (((p as any)?.build_count as number) ?? 1) + 1;
      await db().from("member_pieces").update({ status: "owned", build_count: n } as any).eq("id", rr.piece_id);
      await logEvent(rr.piece_id, "rebuilt", `Rebuilt from new under the same number. Build ${n}.`, actor);
    } else if (data.status === "declined") {
      await db().from("member_pieces").update({ status: "owned" } as any).eq("id", rr.piece_id);
    }
    return { ok: true };
  });
