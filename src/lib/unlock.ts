import { KORE_SUPABASE_ANON_KEY, KORE_SUPABASE_URL, supabase } from "@/integrations/kore-supabase/client";

/**
 * Fingerprint unlock. A web page cannot read a finger on glass, so the phone or
 * computer does it: the fingerprint on screen asks for this device's passkey,
 * which its own sensor (or screen lock) releases. KORE never sees a fingerprint.
 *
 * The device remembers a picture of the card, without its sign-in code, so the
 * sign-in screen can show whose it is.
 */
export type Lock = { userId: string; name: string; card: string };

const KEY = "kore.lock";

export function readLock(): Lock | null {
  try {
    const l = JSON.parse(localStorage.getItem(KEY) ?? "null") as Lock | null;
    return l?.userId && l.card ? l : null;
  } catch { return null; }
}

export function saveLock(lock: Lock) {
  try { localStorage.setItem(KEY, JSON.stringify(lock)); } catch { /* storage full or blocked: the normal sign-in stays */ }
}

export function forgetLock() {
  try { localStorage.removeItem(KEY); } catch { /* nothing to forget */ }
}

/** True when the project has passkeys switched on and this browser can use them. */
export async function unlockAvailable(): Promise<boolean> {
  if (typeof window === "undefined" || !window.PublicKeyCredential) return false;
  try {
    const r = await fetch(`${KORE_SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: KORE_SUPABASE_ANON_KEY } });
    return (await r.json()).passkeys_enabled === true;
  } catch { return false; }
}

const cancelled = (e: { name?: string; message?: string }) => /NotAllowed|cancel|abort|timed out|not allowed/i.test(`${e.name} ${e.message}`);

export async function enrol() {
  const { error } = await supabase.auth.registerPasskey();
  // Already on this device: that is what was wanted.
  if (!error || /already|credential_exists|previously registered/i.test(`${(error as { code?: string }).code} ${error.message}`)) return;
  if (/RP ID|relying party/i.test(error.message)) throw new Error("Fingerprint unlock is not set up for this address yet.");
  throw new Error(cancelled(error) ? "Nothing was changed. Try again when you are ready." : error.message);
}

export async function unlock(): Promise<string> {
  const { data, error } = await supabase.auth.signInWithPasskey();
  if (error) throw new Error(cancelled(error) ? "Not unlocked. Touch the fingerprint to try again." : "This device could not unlock your space. Sign in with your password.");
  return data.session!.user.id;
}

/** Removes every passkey on the account, so no device can unlock it any more. */
export async function removeUnlock() {
  forgetLock();
  try {
    const { data } = await supabase.auth.passkey.list();
    for (const k of data ?? []) await supabase.auth.passkey.delete({ passkeyId: k.id });
  } catch { /* passkeys are not switched on */ }
}
