// Server-only: which released pieces a visitor may see and buy.
import { SHOW_DAYS, type Product } from "@/lib/products";
import { db, tierReaches } from "@/lib/members.server";

type CatalogueRecord = {
  slug?: string;
  series?: string;
  name?: string;
  number?: string;
  collection_slug?: string;
  variant_slug?: string;
  category?: Product["category"];
  price_ngn?: number;
  currency?: Product["currency"];
  description?: string;
  material?: string;
  origin?: string;
  sizes?: string[];
  colorways?: Array<{ name: string; hex: string }>;
  images?: string[];
  hero?: string;
  /** The lowest membership that sees it first. Empty means everyone. */
  early_tier?: string | null;
  featured?: boolean;
  is_new?: boolean;
  status?: string;
  sort_order?: number;
  released_at?: string | null;
  show_days?: number;
};

/** A released piece is shown for a short while, then taken down again. */
const onShow = (row: CatalogueRecord) => {
  if (!["live", "active"].includes(row.status || "") || !row.released_at) return false;
  const days = Number(row.show_days) > 0 ? Number(row.show_days) : SHOW_DAYS;
  const age = Date.now() - Date.parse(row.released_at);
  return age >= 0 && age < days * 86_400_000;
};

const normalise = (row: CatalogueRecord): Product | null => {
  if (!row.slug || !row.name) return null;
  const images = Array.isArray(row.images) ? row.images.filter(Boolean) : [];
  return {
    slug: row.slug,
    name: row.name,
    number: row.number || "—",
    collection: row.collection_slug || "forme",
    variant: row.variant_slug || "forme-i",
    category: row.category || "set",
    price: Math.round(Number(row.price_ngn || 0) * 100),
    currency: row.currency || "NGN",
    fabric: row.material || "Material specification pending",
    origin: row.origin || "Designed by KORE",
    story: row.description || "",
    sizes: Array.isArray(row.sizes) && row.sizes.length ? row.sizes : ["Made to measure"],
    colorways:
      Array.isArray(row.colorways) && row.colorways.length
        ? row.colorways
        : [{ name: "As shown", hex: "#777777" }],
    images,
    hero: row.hero || images[0],
    members_only: !!row.early_tier,
    featured: !!row.featured,
    is_new: !!row.is_new,
  };
};

export async function loadCatalogue(tier: string | null = null): Promise<Product[]> {
  const { data, error } = await db()
    .from("site_content")
    .select("value")
    .eq("key", "catalog.products")
    .maybeSingle();

  if (error || !Array.isArray(data?.value)) return [];
  return data.value
    .filter((row: CatalogueRecord) => onShow(row) && (!row.early_tier || tierReaches(tier, row.early_tier)))
    .sort((a: CatalogueRecord, b: CatalogueRecord) => Number(a.sort_order || 0) - Number(b.sort_order || 0))
    .map(normalise)
    .filter((item: Product | null): item is Product => !!item && item.images.length > 0);
}

/** True when a piece is on release but only for members so far. */
export async function isEarly(slug: string) {
  const { data } = await db().from("site_content").select("value").eq("key", "catalog.products").maybeSingle();
  return Array.isArray(data?.value) && (data.value as CatalogueRecord[]).some((r) => r.slug === slug && onShow(r) && !!r.early_tier);
}
