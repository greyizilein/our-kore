import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/integrations/kore-supabase/admin.server";
import { KORE_SUPABASE_URL, KORE_SUPABASE_ANON_KEY } from "@/integrations/kore-supabase/client";
import { SHOW_DAYS, type Product } from "@/lib/products";
import { logEvent } from "@/lib/registry.server";
import { allow, audit, flag, readImage, requireMember, visitor } from "@/lib/members.server";
import { codeHashes, randomToken } from "@/lib/passport.server";

// --- Admin gate -----------------------------------------------------------
async function getAuthedUser(token: string) {
  if (!token) throw new Error("Unauthorized");
  // Env vars are preferred; fall back to the hardcoded public values in client.ts
  // so server functions work even when KORE_SUPABASE_* env vars aren't set in Vercel.
  const url = process.env.KORE_SUPABASE_URL || KORE_SUPABASE_URL;
  const anon = process.env.KORE_SUPABASE_ANON_KEY || process.env.KORE_SUPABASE_PUBLISHABLE_KEY || KORE_SUPABASE_ANON_KEY;
  const c = createClient(url, anon, { global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data, error } = await c.auth.getUser();
  if (error || !data.user) throw new Error("Unauthorized");
  return data.user;
}

async function isAdmin(userId: string, email: string | undefined): Promise<boolean> {
  const envList = (process.env.KORE_ADMIN_EMAILS || "")
    .split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  const list = [...new Set([...envList, "grey.izilein@gmail.com"])];
  // Email check never needs supabaseAdmin — works without service role key.
  if (email && list.includes(email.toLowerCase())) return true;
  // Fallback: earliest registered user is admin. Requires service role key.
  try {
    const { data } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    const users = ((data as any)?.users ?? []) as Array<{ id: string; created_at: string }>;
    if (users.length === 0) return false;
    if (users.length === 1 && users[0].id === userId) return true;
    const earliest = [...users].sort((a, b) =>
      new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    )[0];
    return !!earliest && earliest.id === userId;
  } catch {
    return false;
  }
}

async function requireAdmin(token: string) {
  const user = await getAuthedUser(token);
  if (!(await isAdmin(user.id, user.email))) throw new Error("Forbidden");
  return user;
}

// --- Server functions -----------------------------------------------------

export const adminWhoAmI = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string }) => d)
  .handler(async ({ data }) => {
    const user = await getAuthedUser(data.token);
    const admin = await isAdmin(user.id, user.email);
    return { email: user.email, id: user.id, admin };
  });

export const adminStats = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string }) => d)
  .handler(async ({ data }) => {
    await requireAdmin(data.token);
    const [orders, products, users] = await Promise.all([
      supabaseAdmin.from("orders").select("*", { count: "exact", head: true }),
      supabaseAdmin.from("products").select("*", { count: "exact", head: true }),
      supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1 }),
    ]);
    const revRes = await supabaseAdmin.from("orders").select("total_amount").neq("status", "review").limit(1000);
    const revenue = (revRes.data ?? []).reduce<number>((s, r: any) => s + Number(r.total_amount ?? 0), 0);
    return {
      orders: orders.count ?? 0,
      products: products.count ?? 0,
      members: (users.data as any)?.total ?? (users.data as any)?.users?.length ?? 0,
      revenue,
    };
  });

export const adminListOrders = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string }) => d)
  .handler(async ({ data }) => {
    await requireAdmin(data.token);
    const { data: rows, error } = await supabaseAdmin
      .from("orders").select("*").order("created_at", { ascending: false }).limit(200);
    if (error) throw new Error(error.message);
    return { orders: rows ?? [] };
  });

export const adminListMembers = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string }) => d)
  .handler(async ({ data }) => {
    await requireAdmin(data.token);
    const { data: res, error } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 200 });
    if (error) throw new Error(error.message);
    return {
      members: ((res as any)?.users ?? []).map((u: any) => ({
        id: u.id,
        email: u.email,
        created_at: u.created_at,
        last_sign_in_at: u.last_sign_in_at,
        full_name: u.user_metadata?.full_name ?? null,
      })),
    };
  });

type AdminProductInput = {
  id?: string;
  slug: string;
  series: string;
  name: string;
  number: string;
  collection_slug: string;
  variant_slug: string;
  category: string;
  price_ngn: number;
  currency: string;
  status: string;
  sort_order: number;
  description?: string;
  material?: string;
  origin?: string;
  sizes?: string[];
  colorways?: Array<{ name: string; hex: string }>;
  images?: string[];
  hero?: string;
  featured?: boolean;
  is_new?: boolean;
  /** The lowest membership that sees it first. Empty: everyone. */
  early_tier?: string | null;
  released_at?: string | null;
  show_days?: number;
};

// A starting point for Admin. It stays on the server until it is released.
const FORMME_I_PRODUCT: Product = {
  slug: "formme-i-full-set",
  number: "001",
  name: "FORMME I — Full Set",
  collection: "forme",
  variant: "forme-i",
  category: "set",
  price: 35_000_000,
  currency: "NGN",
  fabric: "Breathable cotton–lyocell twill",
  origin: "Designed by KORE · made to order",
  story:
    "The first complete KORE wardrobe system: a generously cut outer shirt, inner layer and relaxed cuffed trouser. The outer shirt is designed to sit away from the body like a light jacket, while the trouser falls cleanly and finishes at the ankle.",
  sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL"],
  colorways: [
    { name: "KORE Blue", hex: "#173FAE" },
    { name: "Signal Yellow", hex: "#D9A51A" },
    { name: "Yellow / Black", hex: "#D9A51A" },
    { name: "Black", hex: "#111111" },
    { name: "White / Maroon", hex: "#741C2B" },
    { name: "Black / White", hex: "#F5F5F3" },
  ],
  images: [],
  hero: "",
  featured: true,
  is_new: true,
};

const formmeIAdminSeed: AdminProductInput = {
  slug: FORMME_I_PRODUCT.slug,
  series: "FORMME I",
  name: FORMME_I_PRODUCT.name,
  number: FORMME_I_PRODUCT.number,
  collection_slug: FORMME_I_PRODUCT.collection,
  variant_slug: FORMME_I_PRODUCT.variant || "forme-i",
  category: FORMME_I_PRODUCT.category,
  price_ngn: FORMME_I_PRODUCT.price / 100,
  currency: FORMME_I_PRODUCT.currency,
  status: "draft",
  sort_order: 1,
  description: FORMME_I_PRODUCT.story,
  material: FORMME_I_PRODUCT.fabric,
  origin: FORMME_I_PRODUCT.origin,
  sizes: FORMME_I_PRODUCT.sizes,
  colorways: FORMME_I_PRODUCT.colorways,
  images: FORMME_I_PRODUCT.images,
  hero: FORMME_I_PRODUCT.hero,
  featured: true,
  is_new: true,
};

async function readExtendedCatalogue(): Promise<AdminProductInput[]> {
  const { data } = await supabaseAdmin
    .from("site_content")
    .select("value")
    .eq("key", "catalog.products")
    .maybeSingle();
  return Array.isArray(data?.value) ? data.value : [];
}

export const adminListProducts = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string }) => d)
  .handler(async ({ data }) => {
    await requireAdmin(data.token);
    const [{ data: rows, error }, extended] = await Promise.all([
      supabaseAdmin.from("products").select("*").order("sort_order", { ascending: true }),
      readExtendedCatalogue(),
    ]);
    if (error) throw new Error(error.message);

    const extendedById = new Map(extended.filter((p) => p.id).map((p) => [p.id, p]));
    const merged = (rows ?? []).map((row: any) => ({ ...row, ...(extendedById.get(row.id) ?? {}) }));
    for (const product of extended) {
      if (!product.id || !merged.some((row: any) => row.id === product.id)) merged.push(product);
    }
    if (!merged.some((row: any) => row.slug === FORMME_I_PRODUCT.slug)) merged.push(formmeIAdminSeed);

    merged.sort((a: any, b: any) => Number(a.sort_order || 0) - Number(b.sort_order || 0));
    return { products: merged };
  });

export const adminUpsertProduct = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string; product: AdminProductInput }) => d)
  .handler(async ({ data }) => {
    await requireAdmin(data.token);
    const input = data.product;
    if (!input.slug || !input.name) throw new Error("Product name and slug are required.");

    const basic: any = {
      series: input.series || "",
      name: input.name,
      price_ngn: Number(input.price_ngn || 0),
      status: input.status || "draft",
      sort_order: Number(input.sort_order || 0),
      description: input.description || "",
      material: input.material || "",
      updated_at: new Date().toISOString(),
    };
    if (input.id && /^[0-9a-f-]{36}$/i.test(input.id)) basic.id = input.id;

    const { data: saved, error } = await supabaseAdmin
      .from("products")
      .upsert(basic)
      .select("id")
      .single();
    if (error) throw new Error(error.message);

    const catalogue = await readExtendedCatalogue();
    const before = catalogue.find((item) => item.id === saved.id || item.slug === input.slug);
    const isLive = (s?: string) => ["live", "active"].includes(s || "");
    const record: AdminProductInput = {
      ...input,
      // The clock starts when a piece goes live. Editing it does not restart it.
      released_at: isLive(input.status) ? (isLive(before?.status) && before?.released_at) || new Date().toISOString() : null,
      show_days: Number(input.show_days) > 0 ? Number(input.show_days) : SHOW_DAYS,
      early_tier: ["access", "reserve", "atelier", "circle"].includes(input.early_tier ?? "") ? input.early_tier : null,
      id: saved.id,
      price_ngn: Number(input.price_ngn || 0),
      sort_order: Number(input.sort_order || 0),
      images: Array.isArray(input.images) ? input.images.filter(Boolean) : [],
      sizes: Array.isArray(input.sizes) ? input.sizes.filter(Boolean) : [],
      colorways: Array.isArray(input.colorways) ? input.colorways.filter((c) => c?.name) : [],
    };
    const next = catalogue.filter((item) => item.id !== saved.id && item.slug !== record.slug);
    next.push(record);
    next.sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0));

    const { error: contentError } = await supabaseAdmin.from("site_content").upsert(
      { key: "catalog.products", value: next, updated_at: new Date().toISOString() },
      { onConflict: "key" },
    );
    if (contentError) throw new Error(contentError.message);
    return { ok: true, product: record };
  });

export const adminDeleteProduct = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string; id: string; slug?: string }) => d)
  .handler(async ({ data }) => {
    await requireAdmin(data.token);
    if (/^[0-9a-f-]{36}$/i.test(data.id)) {
      const { error } = await supabaseAdmin.from("products").delete().eq("id", data.id);
      if (error) throw new Error(error.message);
    }
    const catalogue = await readExtendedCatalogue();
    const next = catalogue.filter((item) => item.id !== data.id && (!data.slug || item.slug !== data.slug));
    const { error: contentError } = await supabaseAdmin.from("site_content").upsert(
      { key: "catalog.products", value: next, updated_at: new Date().toISOString() },
      { onConflict: "key" },
    );
    if (contentError) throw new Error(contentError.message);
    return { ok: true };
  });

export const adminUploadProductImage = createServerFn({ method: "POST" })
  .inputValidator((d: {
    token: string;
    product_slug: string;
    filename: string;
    data_base64: string;
    content_type: string;
  }) => d)
  .handler(async ({ data }) => {
    await requireAdmin(data.token);
    const allowed: Record<string, string> = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
      "image/avif": "avif",
    };
    const ext = allowed[data.content_type];
    if (!ext) throw new Error("Use a JPG, PNG, WebP or AVIF image.");
    const buf = Buffer.from(data.data_base64, "base64");
    if (buf.byteLength > 5 * 1024 * 1024) throw new Error("Each image must be 5 MB or smaller.");

    try {
      await supabaseAdmin.storage.createBucket("product-images", {
        public: true,
        fileSizeLimit: 5 * 1024 * 1024,
        allowedMimeTypes: Object.keys(allowed),
      });
    } catch { /* bucket already exists */ }

    const slug = (data.product_slug || "unassigned").toLowerCase().replace(/[^a-z0-9-]/g, "-");
    const unique = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const path = `${slug}/${unique}.${ext}`;
    const { error } = await supabaseAdmin.storage.from("product-images").upload(path, buf, {
      contentType: data.content_type,
      cacheControl: "31536000",
      upsert: false,
    });
    if (error) throw new Error(error.message);
    const { data: publicData } = supabaseAdmin.storage.from("product-images").getPublicUrl(path);
    return { url: publicData.publicUrl };
  });

export const adminExportAll = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string }) => d)
  .handler(async ({ data }) => {
    await requireAdmin(data.token);
    const [orders, products, users] = await Promise.all([
      supabaseAdmin.from("orders").select("*"),
      supabaseAdmin.from("products").select("*"),
      supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    ]);
    return {
      exported_at: new Date().toISOString(),
      orders: orders.data ?? [],
      products: products.data ?? [],
      members: ((users.data as any)?.users ?? []).map((u: any) => ({
        id: u.id, email: u.email, created_at: u.created_at,
        last_sign_in_at: u.last_sign_in_at, metadata: u.user_metadata,
      })),
    };
  });

// --- Self-service profile (any signed-in user) ----------------------------

export const updateMyProfile = createServerFn({ method: "POST" })
  .inputValidator((d: {
    token: string;
    profile: {
      full_name?: string;
      phone?: string;
      agent_name?: string;
      agent_tone?: string;
      city?: string;
      sizing?: string;
    };
  }) => d)
  .handler(async ({ data }) => {
    const user = await getAuthedUser(data.token);
    const merged = { ...(user.user_metadata ?? {}), ...data.profile };
    const { data: res, error } = await supabaseAdmin.auth.admin.updateUserById(user.id, {
      user_metadata: merged,
    });
    if (error) throw new Error(error.message);
    return { ok: true, metadata: res.user?.user_metadata ?? merged };
  });

export const getMyProfile = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string }) => d)
  .handler(async ({ data }) => {
    const user = await getAuthedUser(data.token);
    return {
      email: user.email,
      metadata: user.user_metadata ?? {},
    };
  });

export const uploadAvatar = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string; filename: string; data_base64: string; content_type: string }) => d)
  .handler(async ({ data }) => {
    const user = await getAuthedUser(data.token);
    // Ensure avatars bucket exists (idempotent)
    try { await supabaseAdmin.storage.createBucket("avatars", { public: true }); } catch { /* already exists */ }
    const img = readImage(data.data_base64);
    const path = `${user.id}/avatar.${img.ext}`;
    const { error } = await supabaseAdmin.storage.from("avatars").upload(path, img.buf, {
      contentType: img.type, upsert: true,
    });
    if (error) throw new Error(error.message);
    const { data: pub } = supabaseAdmin.storage.from("avatars").getPublicUrl(path);
    const avatarUrl = `${pub.publicUrl}?t=${Date.now()}`;
    // Store in user_metadata (always works, no migration needed)
    await supabaseAdmin.auth.admin.updateUserById(user.id, {
      user_metadata: { ...(user.user_metadata ?? {}), avatar_url: avatarUrl },
    });
    // Also store in profiles table if the column exists
    try { await supabaseAdmin.from("profiles").upsert({ id: user.id, avatar_url: avatarUrl }, { onConflict: "id" }); } catch { /* column may not exist yet */ }
    return { url: avatarUrl };
  });

// --- Inventory ------------------------------------------------------------
// Requires these tables in Supabase (run once in SQL editor):
//
// create table if not exists inventory (
//   id uuid primary key default gen_random_uuid(),
//   collection_slug text not null,
//   collection_name text not null,
//   piece_slug text not null,
//   piece_name text not null,
//   piece_number text not null default '',
//   total_units integer not null default 0,
//   sold_units integer not null default 0,
//   booked_units integer not null default 0,
//   status text not null default 'active',
//   sort_order integer not null default 0,
//   updated_at timestamptz default now()
// );
// alter table inventory enable row level security;
// create policy "Public read" on inventory for select using (true);
// create policy "Service role write" on inventory for all using (auth.role() = 'service_role');

export const getInventory = createServerFn({ method: "POST" })
  .inputValidator((d: Record<string, never>) => d)
  .handler(async () => {
    const { data } = await supabaseAdmin
      .from("inventory")
      .select("*")
      .order("sort_order", { ascending: true });
    const items = (data ?? []).map((row: any) => ({
      ...row,
      available_units: Math.max(
        0,
        (row.total_units ?? 0) - (row.sold_units ?? 0) - (row.booked_units ?? 0),
      ),
    }));
    return { items };
  });

export const adminUpsertInventory = createServerFn({ method: "POST" })
  .inputValidator(
    (d: {
      token: string;
      item: {
        id?: string;
        collection_slug: string;
        collection_name: string;
        piece_slug: string;
        piece_name: string;
        piece_number: string;
        total_units: number;
        sold_units: number;
        booked_units: number;
        status: string;
        sort_order: number;
      };
    }) => d,
  )
  .handler(async ({ data }) => {
    await requireAdmin(data.token);
    const payload: any = { ...data.item, updated_at: new Date().toISOString() };
    if (!payload.id) delete payload.id;
    const { error } = await supabaseAdmin.from("inventory").upsert(payload);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminDeleteInventoryItem = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string; id: string }) => d)
  .handler(async ({ data }) => {
    await requireAdmin(data.token);
    const { error } = await supabaseAdmin.from("inventory").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// --- Member Pieces --------------------------------------------------------

const OWNER_FIELDS =
  "id, serial, public_token, piece_name, piece_number, collection, edition_number, edition_total, colorway, size, material, fabric_weight, fabric_composition, origin, workshop, artisan, thread_color, thread_count, stitching_type, stitching_density, buttons_material, buttons_origin, lining, hardware, care_instructions, production_date, quality_notes, unlocked_at, user_id, status, buyer_email, frozen_at";

/** Links a piece to the person holding its printed code. Works once, for a piece nobody has claimed. */
export const verifyMemberCode = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string; code: string }) => d)
  .handler(async ({ data }) => {
    const { user, member } = await requireMember(data.token);
    if (!user.email_confirmed_at) throw new Error("Confirm your email first. The link is in your inbox.");
    const { ip } = visitor();
    if (!(await allow(`code:user:${user.id}`, 5, 3600)) || !(await allow(`code:ip:${ip}`, 20, 3600))) {
      await flag({ kind: "guessing", severity: "act", title: "Someone is guessing owner codes", detail: `KORE ID ${member.kore_id}.`, member: user.id, dedupe: `guess:${user.id}` });
      throw new Error("Too many tries. Wait an hour, or message KORE.");
    }

    const { data: found } = await supabaseAdmin.from("member_pieces").select(OWNER_FIELDS).in("code_hash", codeHashes(data.code)).limit(1).maybeSingle();
    const piece = found as any;
    if (!piece || piece.status === "available") {
      throw new Error("Code not recognised. Check the code on your owner card and try again.");
    }
    if (piece.frozen_at) {
      await flag({ kind: "frozen", severity: "act", title: "A code was used for a lost or stolen piece", detail: `${piece.serial}, by KORE ID ${member.kore_id}.`, member: user.id, piece: piece.id, dedupe: `frozen-code:${piece.id}:${user.id}` });
      throw new Error("This piece is on hold. Message KORE.");
    }
    if (piece.user_id && piece.user_id !== user.id) throw new Error("This code has already been registered to another account.");
    if (!piece.user_id) {
      const now = new Date().toISOString();
      const { data: won } = await (supabaseAdmin as any).from("member_pieces")
        .update({ user_id: user.id, unlocked_at: now, claimed_at: now, buyer_email: user.email?.toLowerCase() })
        .eq("id", piece.id).is("user_id", null).select("id");
      if (!won?.length) throw new Error("This code has already been registered to another account.");
      const line = { user_id: user.id, email: user.email?.toLowerCase(), kore_id: member.kore_id };
      const { data: open } = await (supabaseAdmin as any).from("ownership_history").update(line).eq("piece_id", piece.id).is("to_at", null).select("id");
      if (!open?.length) await (supabaseAdmin as any).from("ownership_history").insert({ piece_id: piece.id, via: "claim", ...line });
      await logEvent(piece.id, "claimed", "Linked to its owner's KORE space.", "owner");
      await audit(user.id, "piece.claimed", piece.id);
      if (piece.buyer_email && piece.buyer_email !== user.email?.toLowerCase()) {
        await flag({ kind: "claim", title: "A piece was claimed by someone other than its buyer", detail: `${piece.serial}. Often a gift; check if the buyer did not expect it.`, piece: piece.id, member: user.id, dedupe: `claim:${piece.id}` });
      }
      piece.unlocked_at = now;
    }
    const { buyer_email: _b, user_id: _u, ...mine } = piece;
    return { type: "piece" as const, piece: mine, pieces: [] };
  });

export const adminListMemberPieces = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string }) => d)
  .handler(async ({ data }) => {
    await requireAdmin(data.token);
    const { data: rows, error } = await supabaseAdmin
      .from("member_pieces")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) throw new Error(error.message);
    return { pieces: rows ?? [] };
  });

export const adminUpsertMemberPiece = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string; piece: any }) => d)
  .handler(async ({ data }) => {
    await requireAdmin(data.token);
    // Who owns a piece, its number and its public code are not editable here.
    const { user_id: _u, ownership_epoch: _e, code_hash: _h, public_token: _t, serial: _s, edition_id: _d, ...rest } = data.piece ?? {};
    const payload: any = { ...rest, updated_at: new Date().toISOString() };
    if (!payload.id) {
      payload.id = crypto.randomUUID();
      payload.public_token = randomToken(16);
      payload.serial = `KORE-M-${payload.id.slice(0, 8).toUpperCase()}`;
    }
    if (payload.code && !String(payload.code).startsWith("sealed:")) payload.code_hash = codeHashes(String(payload.code))[0];
    payload.code = `sealed:${payload.id}`;
    const { error } = await supabaseAdmin.from("member_pieces").upsert(payload);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminDeleteMemberPiece = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string; id: string }) => d)
  .handler(async ({ data }) => {
    await requireAdmin(data.token);
    const { error } = await supabaseAdmin.from("member_pieces").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });


// SQL to run in Supabase:
// create table contact_messages (
//   id uuid primary key default gen_random_uuid(),
//   name text not null,
//   email text not null,
//   subject text,
//   message text not null,
//   created_at timestamptz default now()
// );
export const submitContact = createServerFn({ method: "POST" })
  .inputValidator((d: { name: string; email: string; subject: string; message: string }) => d)
  .handler(async ({ data }) => {
    const { error } = await supabaseAdmin.from("contact_messages").insert({
      name: data.name,
      email: data.email,
      subject: data.subject || null,
      message: data.message,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
