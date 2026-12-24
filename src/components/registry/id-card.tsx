import { useEffect, useState } from "react";
import { drawCard, type CardFace } from "@/components/registry/idcard";
import { PrintTouch, type Details } from "@/components/registry/print-touch";
import { useAuth } from "@/lib/auth/auth-context";
import { enrol, readLock, saveLock, unlockAvailable } from "@/lib/unlock";
import { faceOnly } from "@/components/registry/face";
import { saveBlob } from "@/components/registry/keepsake";
import { problem } from "@/components/registry/parts";

/** Both sides of the card, with saving and printing at bank-card size. */
export function IdCard({ face, details }: { face: CardFace; details: Omit<Details, "photo"> }) {
  const [sides, setSides] = useState<{ front: string; back: string; noFace: boolean } | null>(null);
  const [copied, setCopied] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [setup, setSetup] = useState<string | null>(null);
  const key = JSON.stringify(face);
  useEffect(() => {
    let on = true;
    Promise.all([drawCard("front", face), drawCard("back", face)])
      .then(([f, b]) => on && setSides({ front: f.toDataURL("image/png"), back: b.toDataURL("image/png"), noFace: !!f.dataset.noFace }))
      .catch((e) => on && setErr(problem(e)));
    return () => { on = false; };
  }, [key]);

  const userId = useAuth().user?.id;
  const [can, setCan] = useState(false);
  const [locked, setLocked] = useState(false);
  useEffect(() => { unlockAvailable().then(setCan); }, []);
  // What the sign-in screen will show on this device: the card, without its code.
  const remember = async () => {
    const full = await drawCard("front", { ...face, veiled: true });
    const small = document.createElement("canvas");
    small.width = full.width / 2; small.height = full.height / 2;
    const g = small.getContext("2d")!;
    g.beginPath(); g.roundRect(0, 0, small.width, small.height, 28); g.clip();
    g.drawImage(full, 0, 0, small.width, small.height);
    saveLock({ userId: userId!, name: face.name, card: small.toDataURL("image/webp", 0.9) });
    setLocked(true);
  };
  useEffect(() => {
    const mine = !!userId && readLock()?.userId === userId;
    setLocked(mine);
    if (mine) remember().catch(() => {});
  }, [key, userId]);

  // The face alone, for the details sheet.
  const [photo, setPhoto] = useState<string | null>(null);
  useEffect(() => { if (face.avatar) faceOnly(face.avatar).then(setPhoto).catch(() => setPhoto(null)); }, [face.avatar]);

  const save = async (side: "front" | "back") => {
    const canvas = await drawCard(side, face);
    canvas.toBlob((b) => b && saveBlob(b, `KORE-ID-${side}.png`), "image/png");
  };
  const about = `${face.name}, KORE ID ${face.koreId}${face.age === null ? "" : `, age ${face.age}`}${face.size ? `, size ${face.size}` : ""}, ${face.membership ?? "Member"} since ${face.since}`;

  if (err) return <p role="alert" className="card">{err}</p>;
  if (!sides) return <p aria-busy="true">Drawing your card…</p>;
  return (
    <>
      {can && !locked && userId && (
        <div className="card no-print">
          <p>Open your space with your fingerprint next time, instead of a password, on this device.</p>
          <div className="row-btns"><button className="btn" onClick={() => enrol().then(remember).catch((e) => setSetup(problem(e)))}>Turn on fingerprint unlock</button></div>
          {setup && <p role="alert">{setup}</p>}
        </div>
      )}
      <div className="idcards print-page">
        <figure>
          <div style={{ position: "relative" }}>
            <img src={sides.front} alt={`Front of your KORE ID card: ${about}. ${face.qr ? "Its faint code opens your space." : ""}`} />
            <PrintTouch details={{ ...details, photo }} />
          </div>
          <figcaption className="soft no-print">Front</figcaption></figure>
        <figure><img src={sides.back} alt="Back of your KORE ID card, with the signature strip and barcode" /><figcaption className="soft no-print">Back</figcaption></figure>
      </div>
      {sides.noFace && <p className="soft no-print" role="status">We could not find a face in your photo. Add a clear photo of your face to show it here.</p>}
      <div className="row-btns no-print">
        {face.proof && <button className="btn ghost" onClick={() => navigator.clipboard.writeText(face.proof!).then(() => setCopied(true), (e) => setErr(problem(e)))}>{copied ? "Link copied" : "Copy chip link"}</button>}
        <button className="btn" onClick={() => save("front").catch((e) => setErr(problem(e)))}>Save front</button>
        <button className="btn ghost" onClick={() => save("back").catch((e) => setErr(problem(e)))}>Save back</button>
        <button className="btn ghost" onClick={() => window.print()}>Print</button>
      </div>
    </>
  );
}
