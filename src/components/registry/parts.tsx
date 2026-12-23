import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { engraving, qrPath } from "@/components/registry/engraving";
import { siteOrigin } from "@/components/registry/codes";
import { useAuth } from "@/lib/auth/auth-context";
import { supabase } from "@/integrations/kore-supabase/client";

export const fmtDay = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
export const fmtTime = (d: string) => new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
export const naira = (n: number) => `₦${Number(n).toLocaleString("en-NG")}`;
export const problem = (e: unknown) => {
  const m = (e as Error)?.message || "";
  return /relation|schema cache|does not exist|could not find the/i.test(m) ? "The registry is being set up. Please try again soon." : m || "That did not work. Please try again.";
};

export function Engraving({ seal, className }: { seal: string; className?: string }) {
  const paths = useMemo(() => engraving(seal), [seal]);
  return (
    <svg viewBox="0 0 600 600" className={className ?? "engraving"} aria-hidden fill="none" stroke="currentColor" strokeWidth="0.7">
      {paths.map((d, i) => <path key={i} d={d} />)}
    </svg>
  );
}

/** The house stamp, with the card's QR code at its centre. */
export function StampQR({ value, ring, label }: { value: string; ring: string; label: string }) {
  const id = useId();
  const qr = useMemo(() => qrPath(value), [value]);
  const quiet = qr.size + 6;
  const box = 118;
  return (
    <svg viewBox="0 0 240 240" className="stamp" role="img" aria-label={label}>
      <defs><path id={id} d="M120 120m-99 0a99 99 0 1 1 198 0a99 99 0 1 1 -198 0" /></defs>
      <circle cx="120" cy="120" r="119" fill="#fff" />
      <circle cx="120" cy="120" r="114" fill="none" stroke="#000" strokeWidth="1.5" />
      <circle cx="120" cy="120" r="90" fill="none" stroke="#000" strokeWidth="0.75" />
      <text fontSize="11" fill="#000" style={{ fontFamily: "var(--font-mono)" }}>
        <textPath href={`#${id}`} textLength="608" lengthAdjust="spacing">{ring}</textPath>
      </text>
      <svg x={120 - box / 2} y={120 - box / 2} width={box} height={box} viewBox={`-3 -3 ${quiet} ${quiet}`} shapeRendering="crispEdges"><path d={qr.d} fill="#000" /></svg>
    </svg>
  );
}

export function PlainQR({ value, label }: { value: string; label: string }) {
  const qr = useMemo(() => qrPath(value), [value]);
  return (
    <svg viewBox={`-3 -3 ${qr.size + 6} ${qr.size + 6}`} role="img" aria-label={label} shapeRendering="crispEdges" style={{ width: "100%", height: "auto", display: "block", background: "#fff" }}>
      <path d={qr.d} fill="#000" />
    </svg>
  );
}

export function Face({ src, name, size = 64 }: { src?: string | null; name?: string | null; size?: number }) {
  return (
    <span className="face" style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {src ? <img src={src} alt="" /> : (name || "K").replace("@", "")[0].toUpperCase()}
    </span>
  );
}

export function Field({ label, children, hint }: { label: string; children: (id: string) => ReactNode; hint?: string }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children(id)}
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}

/** A form that says when it is working, what went wrong and when it is done. */
export function Act({ children, label, busyLabel, onSubmit, ghost }: { children?: ReactNode; label: string; busyLabel?: string; ghost?: boolean; onSubmit: () => Promise<string | void> }) {
  const [busy, setBusy] = useState(false);
  const [say, setSay] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <form className="act" onSubmit={async (e) => {
      e.preventDefault();
      setBusy(true); setSay(null);
      try { const text = await onSubmit(); if (text) setSay({ ok: true, text }); }
      catch (x) { if ((x as Error)?.message !== "CLOSED") setSay({ ok: false, text: problem(x) }); }
      finally { setBusy(false); }
    }}>
      {children}
      <button className={ghost ? "btn ghost" : "btn"} disabled={busy}>{busy ? busyLabel ?? "One moment" : label}</button>
      {say && <p role={say.ok ? "status" : "alert"} className={say.ok ? "ok" : "err"}>{say.text}</p>}
    </form>
  );
}

/**
 * Some steps need proof that the person at the screen is the owner, not only
 * that the phone is signed in. `run` tries the step; when the server asks for
 * proof, the dialog takes the password (or sends an email link) and tries again.
 */
export function useFresh() {
  const { user } = useAuth();
  const [open, setOpen] = useState<{ go: (token: string) => void; stop: () => void } | null>(null);
  const run = async <T,>(step: (token: string) => Promise<T>): Promise<T> => {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token ?? "";
    try { return await step(token); }
    catch (e) {
      if (!/CONFIRM_SIGN_IN/.test((e as Error)?.message ?? "")) throw e;
      const fresh = await new Promise<string>((go, stop) => setOpen({ go, stop: () => stop(new Error("CLOSED")) }));
      return step(fresh);
    }
  };
  const dialog = open && user?.email ? (
    <ConfirmDialog email={user.email} onToken={(t) => { setOpen(null); open.go(t); }} onClose={() => { setOpen(null); open.stop(); }} />
  ) : null;
  return { run, dialog };
}

function ConfirmDialog({ email, onToken, onClose }: { email: string; onToken: (t: string) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [password, setPassword] = useState("");
  const [sent, setSent] = useState(false);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} className="reg sheet" onCancel={(e) => { e.preventDefault(); onClose(); }} aria-labelledby="confirm-title">
      <h3 id="confirm-title">Confirm it is you</h3>
      <p className="soft">This step can move or expose something you own, so KORE asks again. Your card and PIN are not enough here.</p>
      <Act label="Confirm" onSubmit={async () => {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error || !data.session) throw new Error("That password is not right.");
        onToken(data.session.access_token);
      }}>
        <input type="email" value={email} readOnly autoComplete="username" className="sr-only" tabIndex={-1} aria-hidden />
        <Field label={`Password for ${email}`}>{(id) => <input id={id} type="password" autoFocus required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />}</Field>
      </Act>
      {sent ? <p role="status" className="ok">Open the link in your email on this phone, then try the step again.</p> : (
        <Act ghost label="Email me a link instead" onSubmit={async () => {
          const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: window.location.href } });
          if (error) throw error;
          setSent(true);
        }} />
      )}
      <button type="button" className="link" onClick={onClose}>Not now</button>
    </dialog>
  );
}

/** Makes photos small enough to send, and drops the location phones store in them. */
export async function shrinkPhotos(files: FileList | File[] | null, max = 4): Promise<string[]> {
  const out: string[] = [];
  for (const f of [...(files ?? [])].slice(0, max)) {
    const img = await createImageBitmap(f).catch(() => { throw new Error("Use a JPG, PNG or WebP picture."); });
    const k = Math.min(1, 1600 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    out.push(c.toDataURL("image/jpeg", 0.85).split(",")[1]);
  }
  return out;
}

export const absolute = (path: string) => `${siteOrigin()}${path}`;
