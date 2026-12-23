// KORE catalogue. Nothing about a piece is kept here: the public sees a piece only
// while it is on show after its release.

export type Product = {
  slug: string;
  name: string;
  number: string;
  collection: string;
  variant?: string;
  category: "shirt" | "trouser" | "outer" | "knit" | "object" | "set";
  price: number; // minor units: NGN 35,000,000 = ₦350,000
  currency: "EUR" | "USD" | "NGN";
  fabric: string;
  origin: string;
  story: string;
  sizes: string[];
  colorways: { name: string; hex: string }[];
  images: string[];
  hero?: string;
  /** On early release to members. */
  members_only?: boolean;
  featured?: boolean;
  is_new?: boolean;
};

/** Days a released piece stays on show, unless Admin says otherwise. */
export const SHOW_DAYS = 7;

/**
 * What the public site may show. Nothing is listed until it is released from
 * Admin (status "live"); released pieces are added here as they load.
 */
export const PRODUCTS: Product[] = [];

export const findProduct = (slug: string) =>
  PRODUCTS.find((p) => p.slug === slug);

export const productsByCollection = (slug: string) =>
  PRODUCTS.filter((p) => p.collection === slug);

export const formatPrice = (minor: number, currency: string) => {
  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(minor / 100);
  } catch {
    return `${currency} ${(minor / 100).toFixed(0)}`;
  }
};
