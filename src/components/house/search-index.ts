// What the front-page search box looks through. Everything here is already
// public somewhere on the site; journal posts are added when they load.

import { DEFAULT_COLLECTIONS } from "@/lib/collections";
import { FAQ } from "./faq-data";

export type Kind = "piece" | "collection" | "journal" | "house" | "help";
export type Entry = { title: string; kind: Kind; text: string; to: string; params?: Record<string, string>; hash?: string; image?: string; color?: string };

const STATUS = { showing: "now showing", next: "next chapter", atelier: "in the atelier", archived: "archive" } as const;

const collections: Entry[] = DEFAULT_COLLECTIONS.map((c) => ({
  title: `${c.name}, ${STATUS[c.status]}`,
  kind: "collection" as const,
  text: `collection ${c.defaultEditorial.intro} ${c.defaultEditorial.materials}`,
  to: "/collection/$slug",
  params: { slug: c.slug },
  color: c.paletteHex[0],
}));

const house: Entry[] = [
  { title: "The KORE manifesto: five principles", kind: "house", text: "less is more body standard material repair lifetime mending transparent values", to: "/manifesto" },
  { title: "The system: how the pieces work together", kind: "house", text: "modular layering wardrobe architecture combine", to: "/system" },
  { title: "The atelier: where KORE is made", kind: "house", text: "workshop maker tailor hands craft sewing", to: "/atelier" },
  { title: "Membership and the KORE circles", kind: "house", text: "member join circle access reserve repairs", to: "/membership" },
  { title: "Live inventory", kind: "house", text: "stock available sizes remaining", to: "/inventory" },
  { title: "Message the atelier on WhatsApp", kind: "house", text: "contact email phone talk person support", to: "/contact" },
  { title: "My space: your pieces and measurements", kind: "house", text: "account profile fit size orders login", to: "/dashboard" },
];

const help: Entry[] = FAQ.map((f, i) => ({ title: f.q, kind: "help" as const, text: f.a, to: "/", hash: `q-${i + 1}` }));

export const BASE_INDEX: Entry[] = [...collections, ...house, ...help];

const STOP = new Set(["a", "an", "and", "the", "of", "for", "to", "in", "is", "i", "my", "do", "how", "what", "can", "with", "it", "your", "you", "me", "on", "are"]);
const stem = (w: string) => w.replace(/(ies)$/, "y").replace(/(es|s|ed|ing)$/, "");
const words = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9 ]+/g, " ").split(" ").filter(Boolean).map(stem).filter(Boolean);

export function searchHouse(index: Entry[], query: string, kind: Kind | "all"): Entry[] {
  const pool = kind === "all" ? index : index.filter((e) => e.kind === kind);
  const all = words(query);
  const q = all.filter((w) => !STOP.has(w));
  if (!q.length) return pool;
  return pool
    .map((e, i) => {
      const t = words(e.title);
      const b = words(e.text);
      let score = 0;
      for (const w of q) {
        if (t.includes(w)) score += 6;
        else if (w.length > 2 && t.some((x) => x.startsWith(w))) score += 4;
        if (b.includes(w)) score += 2;
        else if (w.length > 2 && b.some((x) => x.startsWith(w))) score += 1;
      }
      return { e, score, i };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .map((r) => r.e);
}
