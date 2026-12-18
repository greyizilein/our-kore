import { createServerFn } from "@tanstack/react-start";
import { supabaseAdmin } from "@/integrations/kore-supabase/admin.server";

// The generated Supabase types do not know the registry tables yet.
function db(): any {
  return supabaseAdmin;
}
import { attachPiecesByEmail, initials, isAdmin, logEvent, requireUser, userFromToken } from "@/lib/registry.server";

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
];

async function editionCounts(editionId: string | null) {
  if (!editionId) return null;
  const { data } = await db().from("edition_counts").select("*").eq("edition_id", editionId).maybeSingle();
  return (data as { total: number; owned: number; unsold: number; retired: number } | null) ?? null;
}

async function requireAdminUser(token: string) {
  const u = await requireUser(token);
  if (!(await isAdmin(u.id, u.email))) throw new Error("Forbidden");
  return u;
}

// ---------------------------------------------------------------------------
// Public: the passport a QR code opens
// ---------------------------------------------------------------------------

export const getPassport = createServerFn({ method: "POST" })
  .inputValidator((d: { ref: string; authToken?: string | null }) => d)
  .handler(async ({ data }) => {
    const ref = (data.ref || "").trim();
    if (!ref || ref.length > 64) return { found: false as const };

    // A scan carries the public token; a typed check can use the serial too.
    let q = db().from("member_pieces").select("*");
    q = /^KORE-/i.test(ref) ? q.eq("serial", ref.toUpperCase()) : q.eq("public_token", ref);
    const { data: piece } = await q.maybeSingle();
    if (!piece) return { found: false as const };
    const p = piece as any;

    const viewer = await userFromToken(data.authToken);
    const isOwner = !!viewer && viewer.id === p.user_id;
    const viewerIsAdmin = viewer ? await isAdmin(viewer.id, viewer.email) : false;

    // Log the scan (not the admin's own checks).
    if (!viewerIsAdmin) {
      await db().from("scan_logs").insert({ piece_id: p.id, viewer_user: viewer?.id ?? null, is_owner: isOwner } as any);
      await db()
        .from("member_pieces")
        .update({ scan_count: (p.scan_count ?? 0) + 1, last_scanned_at: new Date().toISOString() } as any)
        .eq("id", p.id);
    }

    const [{ data: events }, { data: owners }, counts, { data: edition }] = await Promise.all([
      db()
        .from("piece_events")
        .select("kind, note, created_at")
        .eq("piece_id", p.id)
        .eq("public", true)
        .in("kind", PUBLIC_EVENT_KINDS)
        .order("created_at", { ascending: true }),
      db()
        .from("ownership_history")
        .select("user_id, email, display_name, via, from_at, to_at")
        .eq("piece_id", p.id)
        .order("from_at", { ascending: true }),
      editionCounts(p.edition_id),
      p.edition_id
        ? db().from("editions").select("name, colorway, total, opened_at").eq("id", p.edition_id).maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    // Owners are shown by initials only. Names come from profiles when known.
    const ownerRows = (owners ?? []) as any[];
    const ids = ownerRows.map((o) => o.user_id).filter(Boolean);
    const names: Record<string, string | null> = {};
    if (ids.length) {
      const { data: profs } = await db().from("profiles").select("id, full_name").in("id", ids);
      for (const r of (profs ?? []) as any[]) names[r.id] = r.full_name;
    }
    const lineage = ownerRows.map((o, i) => ({
      n: i + 1,
      who: initials(o.display_name || (o.user_id ? names[o.user_id] : null), o.email),
      via: o.via as string,
      since: o.from_at as string,
      until: (o.to_at as string | null) ?? null,
    }));

    return {
      found: true as const,
      isOwner,
      piece: {
        token: p.public_token as string,
        serial: p.serial as string,
        name: p.piece_name as string,
        collection: p.collection as string,
        number: (p.edition_number as string) || "",
        total: (p.edition_total as number) || (edition as any)?.total || null,
        colorway: p.colorway as string | null,
        size: isOwner ? (p.size as string | null) : null,
        material: p.material as string | null,
        composition: p.fabric_composition as string | null,
        workshop: p.workshop as string | null,
        artisan: p.artisan as string | null,
        productionDate: p.production_date as string | null,
        care: isOwner ? (p.care_instructions as string | null) : null,
        status: p.status as PieceStatus,
        buildCount: (p.build_count as number) ?? 1,
        scans: (p.scan_count as number) ?? 0,
        productSlug: p.product_slug as string | null,
        // Private claim code only for the owner.
        claimCode: isOwner ? (p.code as string) : null,
      },
      edition: counts,
      events: (events ?? []) as Array<{ kind: string; note: string | null; created_at: string }>,
      lineage,
      currentOwner: p.user_id || p.buyer_email ? lineage[lineage.length - 1]?.who ?? "Owner" : null,
    };
  });

// ---------------------------------------------------------------------------
// Owner: my pieces, transfers, rebuilds
// ---------------------------------------------------------------------------

export const getMyPieces = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string }) => d)
  .handler(async ({ data }) => {
    const user = await requireUser(data.token);
    const linked = await attachPiecesByEmail(user.id, user.email);

    const { data: rows } = await db()
      .from("member_pieces")
      .select("*")
      .eq("user_id", user.id)
      .order("assigned_at", { ascending: false, nullsFirst: false });
    const pieces = (rows ?? []) as any[];
    const ids = pieces.map((p) => p.id);

    const [ev, tr, rb] = ids.length
      ? await Promise.all([
          db()
            .from("piece_events")
            .select("piece_id, kind, note, created_at")
            .in("piece_id", ids)
            .eq("public", true)
            .order("created_at", { ascending: true }),
          db()
            .from("transfer_requests")
            .select("id, piece_id, to_email, status, created_at")
            .in("piece_id", ids)
            .eq("status", "pending"),
          db()
            .from("rebuild_requests")
            .select("id, piece_id, status, description, created_at")
            .in("piece_id", ids)
            .in("status", ["requested", "received", "rebuilding"]),
        ])
      : [{ data: [] }, { data: [] }, { data: [] }];

    const counts: Record<string, any> = {};
    for (const eid of [...new Set(pieces.map((p) => p.edition_id).filter(Boolean))]) {
      counts[eid] = await editionCounts(eid);
    }

    return {
      linked,
      pieces: pieces.map((p) => ({
        id: p.id as string,
        token: p.public_token as string,
        serial: p.serial as string,
        code: p.code as string,
        name: p.piece_name as string,
        collection: p.collection as string,
        number: p.edition_number as string,
        total: p.edition_total as number | null,
        colorway: p.colorway as string | null,
        size: p.size as string | null,
        material: p.material as string | null,
        status: p.status as PieceStatus,
        buildCount: (p.build_count as number) ?? 1,
        scans: (p.scan_count as number) ?? 0,
        assignedAt: p.assigned_at as string | null,
        edition: p.edition_id ? counts[p.edition_id] : null,
        events: ((ev.data ?? []) as any[]).filter((e) => e.piece_id === p.id),
        transfer: ((tr.data ?? []) as any[]).find((t) => t.piece_id === p.id) ?? null,
        rebuild: ((rb.data ?? []) as any[]).find((r) => r.piece_id === p.id) ?? null,
      })),
    };
  });

async function ownPiece(userId: string, pieceId: string) {
  const { data } = await db().from("member_pieces").select("*").eq("id", pieceId).maybeSingle();
  const p = data as any;
  if (!p || p.user_id !== userId) throw new Error("This piece is not registered to you.");
  return p;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const requestTransfer = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string; pieceId: string; toEmail: string; priceNgn?: number | null; note?: string }) => d)
  .handler(async ({ data }) => {
    const user = await requireUser(data.token);
    const p = await ownPiece(user.id, data.pieceId);
    const to = data.toEmail.trim().toLowerCase();
    if (!EMAIL_RE.test(to)) throw new Error("Enter the new owner's email address.");
    if (to === (user.email || "").toLowerCase()) throw new Error("That is your own email.");
    if (!["owned"].includes(p.status)) throw new Error("A piece can change hands once it is with you and not being rebuilt.");
    const { data: open } = await db()
      .from("transfer_requests").select("id").eq("piece_id", p.id).eq("status", "pending").maybeSingle();
    if (open) throw new Error("A transfer for this piece is already waiting for KORE.");
    await db().from("transfer_requests").insert({
      piece_id: p.id,
      from_user: user.id,
      to_email: to,
      price_ngn: data.priceNgn ?? null,
      note: (data.note || "").slice(0, 500) || null,
    } as any);
    await db().from("member_pieces").update({ status: "transfer_pending" } as any).eq("id", p.id);
    await logEvent(p.id, "transfer_requested", "Owner asked KORE to pass this piece on.", "owner", false);
    return { ok: true };
  });

export const cancelTransfer = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string; pieceId: string }) => d)
  .handler(async ({ data }) => {
    const user = await requireUser(data.token);
    const p = await ownPiece(user.id, data.pieceId);
    await db()
      .from("transfer_requests")
      .update({ status: "cancelled", decided_at: new Date().toISOString(), decided_by: "owner" } as any)
      .eq("piece_id", p.id)
      .eq("status", "pending");
    if (p.status === "transfer_pending") {
      await db().from("member_pieces").update({ status: "owned" } as any).eq("id", p.id);
    }
    return { ok: true };
  });

export const requestRebuild = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string; pieceId: string; description: string }) => d)
  .handler(async ({ data }) => {
    const user = await requireUser(data.token);
    const p = await ownPiece(user.id, data.pieceId);
    const desc = data.description.trim();
    if (desc.length < 10) throw new Error("Tell us what happened to the piece, in a sentence or two.");
    if (p.status !== "owned") throw new Error("This piece is already with KORE.");
    await db().from("rebuild_requests").insert({ piece_id: p.id, user_id: user.id, description: desc.slice(0, 2000) } as any);
    await logEvent(p.id, "rebuild_requested", "Sent back to KORE to be rebuilt under the same number.", "owner");
    return { ok: true };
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
    return { id: id as string };
  });

export const adminListRegistry = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string; editionId?: string; status?: string; q?: string; limit?: number }) => d)
  .handler(async ({ data }) => {
    await requireAdminUser(data.token);
    let q = db()
      .from("member_pieces")
      .select("id, code, public_token, serial, piece_name, collection, edition_number, edition_total, colorway, size, status, build_count, buyer_email, user_id, order_id, scan_count, assigned_at, edition_id")
      .order("serial", { ascending: true })
      .limit(Math.min(data.limit ?? 500, 2000));
    if (data.editionId) q = q.eq("edition_id", data.editionId);
    if (data.status) q = q.eq("status", data.status);
    if (data.q) {
      const s = data.q.trim().replace(/[%,]/g, "");
      q = q.or(`serial.ilike.%${s}%,buyer_email.ilike.%${s}%,code.ilike.%${s}%`);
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
    const { error } = await db().from("member_pieces").update({ status: data.status } as any).in("id", ids);
    if (error) throw new Error(error.message);
    const kind = data.status === "owned" ? "delivered" : data.status === "out_of_circulation" ? "retired" : data.status;
    const note = data.note?.trim() || ADMIN_STATUS_EVENTS[data.status] || "Status updated.";
    for (const id of ids) await logEvent(id, kind, note, `admin:${admin.email}`);
    return { ok: true, count: ids.length };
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
    const [{ data: transfers }, { data: rebuilds }] = await Promise.all([
      db()
        .from("transfer_requests")
        .select("*, member_pieces(serial, piece_name, colorway, edition_number, edition_total, buyer_email)")
        .order("created_at", { ascending: false })
        .limit(200),
      db()
        .from("rebuild_requests")
        .select("*, member_pieces(serial, piece_name, colorway, edition_number, edition_total, build_count, buyer_email)")
        .order("created_at", { ascending: false })
        .limit(200),
    ]);
    return { transfers: (transfers ?? []) as any[], rebuilds: (rebuilds ?? []) as any[] };
  });

export const adminDecideTransfer = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string; id: string; approve: boolean }) => d)
  .handler(async ({ data }) => {
    const admin = await requireAdminUser(data.token);
    const { data: t } = await db().from("transfer_requests").select("*").eq("id", data.id).maybeSingle();
    const tr = t as any;
    if (!tr || tr.status !== "pending") throw new Error("This request has already been decided.");
    const now = new Date().toISOString();
    await db()
      .from("transfer_requests")
      .update({ status: data.approve ? "approved" : "rejected", decided_at: now, decided_by: admin.email } as any)
      .eq("id", tr.id);

    if (!data.approve) {
      await db().from("member_pieces").update({ status: "owned" } as any).eq("id", tr.piece_id);
      return { ok: true };
    }

    // Find the new owner's account if they already have one.
    let newUserId: string | null = null;
    try {
      const { data: list } = await db().auth.admin.listUsers({ page: 1, perPage: 1000 });
      const hit = ((list as any)?.users ?? []).find((u: any) => (u.email || "").toLowerCase() === tr.to_email);
      newUserId = hit?.id ?? null;
    } catch {
      /* the piece syncs on their first sign-in instead */
    }

    await db().from("ownership_history").update({ to_at: now } as any).eq("piece_id", tr.piece_id).is("to_at", null);
    await db()
      .from("ownership_history")
      .insert({ piece_id: tr.piece_id, user_id: newUserId, email: tr.to_email, via: "transfer", from_at: now } as any);
    await db()
      .from("member_pieces")
      .update({
        user_id: newUserId,
        buyer_email: tr.to_email,
        status: "owned",
        claimed_at: newUserId ? now : null,
        // A new private claim code for the new owner; the old one stops working.
        code: crypto.randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase(),
      } as any)
      .eq("id", tr.piece_id);
    await logEvent(tr.piece_id, "transferred", "Passed to a new owner. Approved by KORE.", `admin:${admin.email}`);
    return { ok: true };
  });

export const adminUpdateRebuild = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string; id: string; status: "received" | "rebuilding" | "returned" | "declined"; note?: string }) => d)
  .handler(async ({ data }) => {
    const admin = await requireAdminUser(data.token);
    const { data: r } = await db().from("rebuild_requests").select("*").eq("id", data.id).maybeSingle();
    const rr = r as any;
    if (!rr) throw new Error("Request not found.");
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
