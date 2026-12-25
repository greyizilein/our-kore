/** The house's live address. */
export const LIVE_SITE = "https://our-kore.vercel.app";

/** Addresses the site has left. A setting that still names one is ignored. */
const RETIRED = /kore-umber-eta/i;

/** The address to put in links and codes: the one configured, unless it is retired. */
export function siteAddress(configured: string | undefined, fallback: string = LIVE_SITE) {
  const value = configured?.trim().replace(/\/+$/, "");
  return value && !RETIRED.test(value) ? value : fallback;
}
