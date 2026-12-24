// The KORE ID: a unique string a customer keeps for life, e.g. 7F3K-9QWX-2M4T.
// No letters that look like numbers (I, L, O, U). The last character is a check,
// so a mistyped ID is caught before anything is looked up.

const A = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

function check(body: string) {
  let s = 0;
  for (let i = 0; i < body.length; i++) s = (s * 2 + A.indexOf(body[i]) * (i + 3)) % 31;
  return A[s];
}

export function makeKoreId(random: (n: number) => Uint8Array) {
  const body = [...random(11)].map((b) => A[b & 31]).join("");
  return formatKoreId(body + check(body));
}

export const formatKoreId = (raw: string) => raw.replace(/(.{4})(?=.)/g, "$1-");

/** The ID in its written form, or null when it cannot be a KORE ID. */
export function readKoreId(input: string): string | null {
  const raw = input.toUpperCase().replace(/[\s-]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");
  if (raw.length !== 12 || [...raw].some((c) => !A.includes(c))) return null;
  return check(raw.slice(0, 11)) === raw[11] ? formatKoreId(raw) : null;
}

const RESERVED = new Set(["kore", "admin", "support", "help", "house", "atelier", "registry", "concierge", "official", "owner", "founder", "xeros", "security", "team"]);

/** Why a username cannot be used, or null when it can. */
export function usernameProblem(name: string): string | null {
  if (!/^[a-z0-9_]{3,20}$/i.test(name)) return "Use 3 to 20 letters, numbers or underscores.";
  if (RESERVED.has(name.toLowerCase()) || /^kore/i.test(name)) return "That name belongs to the house.";
  return null;
}
