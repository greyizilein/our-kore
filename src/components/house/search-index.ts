// What the front-page search box looks through. Everything here is already
// public somewhere on the site; journal posts are added when they load.

import { FAQ } from "./faq-data";

export type Kind = "piece" | "collection" | "journal" | "house" | "help";
export type Entry = { title: string; kind: Kind; text: string; to: string; params?: Record<string, string>; hash?: string; image?: string; color?: string };

const house: Entry[] = [
  { title: "A gallery of art, worn daily", kind: "house", text: "collections release gallery", to: "/collection" },
  { title: "The KORE Manifesto: five principles", kind: "house", text: "less is more body standard material repair lifetime mending transparent values", to: "/manifesto" },
  { title: "The system: how the pieces work together", kind: "house", text: "modular layering wardrobe architecture", to: "/system" },
  { title: "The intelligence behind every piece", kind: "house", text: "ai technology science registry passport ownership nft transfer", to: "/system" },
  { title: "The Circle & KORE memberships", kind: "house", text: "member join circle access reserve repairs", to: "/membership" },
  { title: "Live inventory", kind: "house", text: "stock available remaining", to: "/inventory" },
  { title: "Speak to KORE", kind: "house", text: "contact email phone talk person support", to: "/contact" },
  { title: "My space", kind: "house", text: "account profile fit size orders login", to: "/dashboard" },
];

const help: Entry[] = FAQ.map((f, i) => ({ title: f.q, kind: "help" as const, text: f.a, to: "/", hash: `q-${i + 1}` }));

export const BASE_INDEX: Entry[] = [...house, ...help];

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
