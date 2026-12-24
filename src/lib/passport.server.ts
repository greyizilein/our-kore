// Everything secret about the passport. One secret, KORE_PASSPORT_SECRET, lives
// on the server only; the keys below are derived from it and never stored.
import {
  createECDH, createHash, createHmac, createPrivateKey, createPublicKey, hkdfSync,
  randomBytes, scryptSync, sign, timingSafeEqual, verify, type KeyObject,
} from "node:crypto";

export const LIVE_SECONDS = 30;

export function passportReady() {
  return (process.env.KORE_PASSPORT_SECRET ?? "").length >= 32;
}

function secret() {
  const s = process.env.KORE_PASSPORT_SECRET ?? "";
  if (s.length < 32) throw new Error("Passports are being set up. Please try again soon.");
  return s;
}

const derive = (label: string) => Buffer.from(hkdfSync("sha256", secret(), "kore-passport-v1", label, 32));

export function mac(label: string, ...parts: (string | number)[]) {
  return createHmac("sha256", derive(label)).update(JSON.stringify(parts)).digest();
}

export function same(a: string, b: string) {
  const x = createHash("sha256").update(a).digest();
  const y = createHash("sha256").update(b).digest();
  return timingSafeEqual(x, y);
}

export const randomToken = (bytes = 32) => randomBytes(bytes).toString("base64url");
export const random = (n: number) => randomBytes(n);

const A32 = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const base32 = (buf: Buffer, n: number) => [...buf.subarray(0, n)].map((b) => A32[b & 31]).join("");

// --- Private codes and cards ------------------------------------------------

/** The code printed on the owner card. Worked out from the secret, so it is never stored. */
export const pieceCode = (pieceId: string, version: number) =>
  base32(mac("code", pieceId, version), 16).replace(/(.{4})(?=.)/g, "$1-");

const cleanCode = (code: string) => code.toUpperCase().replace(/[^0-9A-Z]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");

/** What the database keeps to recognise a code: useless without the secret. */
export function codeHashes(code: string) {
  return [
    mac("code-index", cleanCode(code)).toString("hex"),
    "legacy:" + createHash("sha256").update(code.trim().toUpperCase()).digest("hex"),
  ];
}

/** The part of a member card's QR that opens the account. Changes when the card is replaced. */
export const cardKey = (userId: string, version: number) => mac("card", userId, version).subarray(0, 16).toString("base64url");

/** The part of a card's public code: proves the card is real, and opens nothing. */
export const cardProof = (userId: string, version: number) => mac("proof", userId, version).subarray(0, 9).toString("base64url");

export function hashPin(pin: string) {
  const salt = randomBytes(16);
  return `${salt.toString("base64url")}.${scryptSync(Buffer.concat([derive("pin"), Buffer.from(pin)]), salt, 32).toString("base64url")}`;
}
export function pinMatches(pin: string, stored: string) {
  const [salt, hash] = stored.split(".");
  const got = scryptSync(Buffer.concat([derive("pin"), Buffer.from(pin)]), Buffer.from(salt, "base64url"), 32);
  return same(got.toString("base64url"), hash);
}

export const fingerprint = (label: string, value: string) => mac(label, value).toString("hex").slice(0, 32);

// --- Live code ----------------------------------------------------------------

type LivePiece = { id: string; user_id: string | null; ownership_epoch: number };
const liveMac = (p: LivePiece, step: number) => mac("live", p.id, p.user_id ?? "", p.ownership_epoch, step);
const digits = (m: Buffer) => String(m.readUInt32BE(16) % 100_000_000).padStart(8, "0");

/** Proof that the owner is here now. It dies in seconds, and with the ownership. */
export function liveCode(p: LivePiece, now = Date.now()) {
  const step = Math.floor(now / 1000 / LIVE_SECONDS);
  const m = liveMac(p, step);
  return {
    link: `${step}.${m.subarray(0, 12).toString("base64url")}`,
    digits: digits(m),
    expiresAt: (step + 1) * LIVE_SECONDS * 1000,
  };
}

/** Current code, or the one before it so a slow scan still counts. */
export function liveMatches(p: LivePiece, given: string, now = Date.now()): boolean {
  if (!p.user_id) return false;
  const step = Math.floor(now / 1000 / LIVE_SECONDS);
  return [step, step - 1].some((s) => {
    const m = liveMac(p, s);
    return same(given, `${s}.${m.subarray(0, 12).toString("base64url")}`) || same(given.replace(/\D/g, ""), digits(m));
  });
}

// --- Signature --------------------------------------------------------------------

let cached: { from: string; key: KeyObject; jwk: { kty: string; crv: string; x: string; y: string; kid: string } } | null = null;

function signingKey() {
  const from = secret();
  if (cached?.from === from) return cached;
  const d = derive("sign");
  const ecdh = createECDH("prime256v1");
  ecdh.setPrivateKey(d);
  const pub = ecdh.getPublicKey();
  const xy = { x: pub.subarray(1, 33).toString("base64url"), y: pub.subarray(33).toString("base64url") };
  const kid = createHash("sha256").update(pub).digest("hex").slice(0, 12);
  const key = createPrivateKey({ key: { kty: "EC", crv: "P-256", d: d.toString("base64url"), ...xy }, format: "jwk" });
  cached = { from, key, jwk: { kty: "EC", crv: "P-256", ...xy, kid } };
  return cached;
}

export const publicKey = () => signingKey().jwk;

/** A standard signed token (ES256) that anyone can check with the public key. */
export function signRecord(payload: Record<string, unknown>) {
  const { key, jwk } = signingKey();
  const enc = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const body = `${enc({ alg: "ES256", typ: "KORE", kid: jwk.kid })}.${enc(payload)}`;
  return `${body}.${sign("sha256", Buffer.from(body), { key, dsaEncoding: "ieee-p1363" }).toString("base64url")}`;
}

export function readRecord(token: string): Record<string, any> | null {
  const [h, p, s] = token.split(".");
  if (!h || !p || !s) return null;
  const key = createPublicKey({ key: signingKey().jwk, format: "jwk" });
  const ok = verify("sha256", Buffer.from(`${h}.${p}`), { key, dsaEncoding: "ieee-p1363" }, Buffer.from(s, "base64url"));
  return ok ? JSON.parse(Buffer.from(p, "base64url").toString()) : null;
}
