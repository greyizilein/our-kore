import { cover } from "@/components/registry/colour";
import { siteOrigin } from "@/components/registry/codes";
import type { CardFace } from "@/components/registry/idcard";
import type { Details } from "@/components/registry/print-touch";
import { absolute, fmtDay } from "@/components/registry/parts";
import type { getMyCard } from "@/lib/members.functions";

export type MyCard = Awaited<ReturnType<typeof getMyCard>>;

const title = (s: string) => s[0].toUpperCase() + s.slice(1);
const nameOf = (c: MyCard) => c.name ?? (c.username ? `@${c.username}` : "Your name");

/** A member's own record, as it is drawn on their card. */
export function faceOf(c: MyCard): CardFace {
  return {
    name: nameOf(c), owner: c.name ?? (c.username ? `@${c.username}` : null), username: c.name ? c.username : null, avatar: c.avatar, koreId: c.koreId, age: c.age, sex: c.sex, city: c.city, size: c.size,
    membership: c.tier ? title(c.tier) : null, since: new Date(c.since).toLocaleDateString("en-GB", { month: "short", year: "numeric" }), cardVersion: c.cardVersion,
    qr: c.cardPath && c.hasPin ? absolute(c.cardPath) : null, proof: c.proofPath ? absolute(c.proofPath) : null, vars: cover(c.colour), host: new URL(siteOrigin()).host,
  };
}

/** What a tap on your own fingerprint lists. Nothing about clothing. */
export function detailsOf(c: MyCard): Omit<Details, "photo"> {
  const rows: [string, string | null][] = [
    ["Username", c.username ? `@${c.username}` : null], ["Age", c.age === null ? null : String(c.age)], ["Sex", c.sex], ["City", c.city],
    ["Email", c.email], ["Phone", c.phone ? `${c.phone}${c.phoneConfirmed ? "" : " (not confirmed)"}` : null],
    ["Membership", c.tier ? title(c.tier) : "Member"], ["Member since", fmtDay(c.since)],
  ];
  return { name: nameOf(c), koreId: c.koreId, rows: rows.filter((r): r is [string, string] => !!r[1]) };
}

/** The card before it is anybody's: no face, no name, no number. */
export const BLANK_CARD: CardFace = {
  blank: true, name: "XXXXX XXXXX", owner: null, username: "xxxxx", avatar: null, koreId: "0000-0000-0000", age: 0, sex: "XXXXX", city: "XXXXX", size: "XX",
  membership: "XXXXX", since: "0000", cardVersion: 0, qr: null, veiled: true, proof: null, host: "",
};
