import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { getPublicCatalogueProducts } from "./catalog.functions";
import { PRODUCTS, type Product } from "./products";
import { useAuth } from "./auth/auth-context";
import { cart } from "./cart-store";

let request: Promise<Product[]> | null = null;
let requestedBy: string | undefined;

/** Released pieces, fetched once per visit. `null` while loading. */
export function useReleased() {
  const fetcher = useServerFn(getPublicCatalogueProducts);
  const [items, setItems] = useState<Product[] | null>(null);
  // Members may see early releases, so the list is asked for again after signing in or out.
  const { session, loading } = useAuth();
  const who = session?.user?.id;
  useEffect(() => {
    if (loading) return;
    if (requestedBy !== who) { request = null; requestedBy = who; }
    request ??= fetcher({ data: { token: session?.access_token ?? null } })
      .then(({ products }) => {
        PRODUCTS.splice(0, PRODUCTS.length, ...products);
        cart.refresh();
        return products;
      })
      .catch(() => {
        request = null;
        return [];
      });
    let live = true;
    request.then((p) => live && setItems(p));
    return () => {
      live = false;
    };
  }, [fetcher, who, loading]);
  return items;
}

/** Collections with a piece on show. Names and colours stay hidden otherwise. */
export const onShowOnly = <T extends { slug: string }>(collections: T[], items: Product[] | null) =>
  collections.filter((c) => items?.some((p) => p.collection === c.slug));
