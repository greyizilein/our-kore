import { useRef, useState } from "react";
import { PRINT_BOX } from "@/components/registry/idcard";
import { Face } from "@/components/registry/parts";
import { whatsappUrl } from "@/lib/whatsapp";

const HOLD_MS = 600;

export type Details = { name: string; photo: string | null; koreId: string; rows: [string, string][] };

/** The fingerprint on your own card: tap for your details, hold for WhatsApp. */
export function PrintTouch({ details }: { details: Details }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const timer = useRef(0);
  const held = useRef(false);
  const [ready, setReady] = useState(false);
  const chat = whatsappUrl(`Hi KORE, my KORE ID is ${details.koreId}.`);

  const stop = () => { window.clearTimeout(timer.current); setReady(false); };
  const press = () => {
    held.current = false;
    timer.current = window.setTimeout(() => { held.current = true; setReady(true); navigator.vibrate?.(30); }, HOLD_MS);
  };
  // Opened on release, which is still the owner's own gesture, so no browser blocks it.
  const act = () => {
    stop();
    if (held.current) {
      held.current = false;
      // "noopener" would make open() answer null even when it works, so the link back is cut by hand.
      const tab = window.open(chat, "_blank");
      if (tab) tab.opener = null; else window.location.assign(chat);
    }
    else dialog.current?.showModal();
  };

  return (
    <>
      <button type="button" className={`print-hit no-print${ready ? " ready" : ""}`} aria-label="Fingerprint: tap for your details, hold for WhatsApp"
        onPointerDown={press} onPointerLeave={stop} onPointerCancel={() => { stop(); held.current = false; }} onClick={act} onContextMenu={(e) => e.preventDefault()}
        style={{ left: `${PRINT_BOX.left * 100}%`, top: `${PRINT_BOX.top * 100}%`, width: `${PRINT_BOX.width * 100}%`, height: `${PRINT_BOX.height * 100}%` }} />
      <p className="hold-hint soft no-print" role="status">{ready ? "Let go to open WhatsApp" : "Tap the fingerprint for your details. Hold it for WhatsApp."}</p>
      <dialog ref={dialog} className="reg sheet" aria-label="Your details" onClick={(e) => e.target === dialog.current && dialog.current?.close()}>
        <div className="cardholder">
          <Face size={72} src={details.photo} name={details.name} />
          <div><h3>{details.name}</h3><p className="mono">{details.koreId}</p></div>
        </div>
        <dl className="details">{details.rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <div className="row-btns">
          <a className="btn" href={chat} target="_blank" rel="noreferrer">WhatsApp</a>
          <button type="button" className="btn ghost" onClick={() => dialog.current?.close()}>Close</button>
        </div>
      </dialog>
    </>
  );
}
