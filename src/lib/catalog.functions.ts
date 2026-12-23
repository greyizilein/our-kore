import { createServerFn } from "@tanstack/react-start";
import { isEarly, loadCatalogue } from "@/lib/catalog.server";
import { tierOf } from "@/lib/members.server";
import { userFromToken } from "@/lib/registry.server";

const tierFor = async (token?: string | null) => (token ? tierOf((await userFromToken(token))?.id) : null);

export const getPublicCatalogueProducts = createServerFn({ method: "POST" })
  .inputValidator((d: { collection?: string; variant?: string; token?: string | null }) => d)
  .handler(async ({ data }) => {
    const products = (await loadCatalogue(await tierFor(data.token))).filter(
      (product) =>
        (!data.collection || product.collection === data.collection) &&
        (!data.variant || !product.variant || product.variant === data.variant),
    );
    return { products };
  });

export const getPublicCatalogueProduct = createServerFn({ method: "POST" })
  .inputValidator((d: { slug: string; token?: string | null }) => d)
  .handler(async ({ data }) => {
    const product = (await loadCatalogue(await tierFor(data.token))).find((item) => item.slug === data.slug) ?? null;
    return { product, early: !product && (await isEarly(data.slug)) };
  });
