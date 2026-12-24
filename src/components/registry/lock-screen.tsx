import { useState } from "react";
import { PRINT_BOX } from "@/components/registry/idcard";
import { problem } from "@/components/registry/parts";
import { forgetLock, unlock, type Lock } from "@/lib/unlock";

/** The sign-in screen on a device that knows its owner: their card, and a finger. */
export function LockScreen({ lock, onOpen, onPassword, onForget }: { lock: Lock; onOpen: () => void; onPassword: () => void; onForget: () => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const touch = async () => {
    setBusy(true); setErr(null);
    try {
      // The passkey decides who this is; a different person's clears the old card.
      if ((await unlock()) !== lock.userId) forgetLock();
      onOpen();
    } catch (e) { setErr(problem(e)); setBusy(false); }
  };

  return (
    <div className="reg"><section><div className="wrap narrow lockscreen">
      <h1>{busy ? "Opening your space" : "Touch to unlock"}</h1>
      <p className="lede">Put your finger on the print, then use this device's fingerprint sensor or screen lock.</p>
      <div className="lockcard">
        <img src={lock.card} alt={`KORE ID card of ${lock.name}`} />
        <button type="button" className="print-hit" onClick={touch} disabled={busy} aria-label="Fingerprint: unlock your space"
          style={{ left: `${PRINT_BOX.left * 100}%`, top: `${PRINT_BOX.top * 100}%`, width: `${PRINT_BOX.width * 100}%`, height: `${PRINT_BOX.height * 100}%` }} />
      </div>
      {err && <p role="alert" className="card">{err}</p>}
      <div className="row-btns">
        <button type="button" className="btn" onClick={touch} disabled={busy}>Unlock</button>
        <button type="button" className="btn ghost" onClick={onPassword}>Use password</button>
        <button type="button" className="btn ghost" onClick={() => { forgetLock(); onForget(); }}>Not you?</button>
      </div>
    </div></section></div>
  );
}
