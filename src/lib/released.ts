import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { getPublicCatalogueProducts } from "./catalog.functions";
import { PRODUCTS, type Product } from "./products";
import { cart } from "./cart-store";

let request: Promise<Product[]> | null = null;

/** Released pieces, fetched once per visit. `null` while loading. */
export function useReleased() {
  const fetcher = useServerFn(getPublicCatalogueProducts);
  const [items, setItems] = useState<Product[] | null>(null);
  useEffect(() => {
    request ??= fetcher({ data: {} })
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
  }, [fetcher]);
  return items;
}

/** Collections with a piece on show. Names and colours stay hidden otherwise. */
export const onShowOnly = <T extends { slug: string }>(collections: T[], items: Product[] | null) =>
  collections.filter((c) => items?.some((p) => p.collection === c.slug));
