// Checks KORE's signature on the visitor's own device, with KORE's public key.
const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

export async function checkSignature(token: string, expect: Record<string, unknown>): Promise<boolean> {
  try {
    const [head, body, sig] = token.split(".");
    const { keys } = await (await fetch("/api/public/passport-key")).json();
    const kid = JSON.parse(new TextDecoder().decode(bytes(head))).kid;
    const jwk = keys.find((k: { kid: string }) => k.kid === kid);
    if (!jwk) return false;
    const key = await crypto.subtle.importKey("jwk", { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y }, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    const ok = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, bytes(sig), new TextEncoder().encode(`${head}.${body}`));
    if (!ok) return false;
    const said = JSON.parse(new TextDecoder().decode(bytes(body)));
    return Object.entries(expect).every(([k, v]) => said[k] === v);
  } catch {
    return false;
  }
}
