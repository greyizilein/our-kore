import { useEffect, useState } from "react";
import { drawCard, PRINT_BOX, type CardFace } from "@/components/registry/idcard";
import { saveBlob } from "@/components/registry/keepsake";
import { problem } from "@/components/registry/parts";

/** Both sides of the card, with saving and printing at bank-card size. */
export function IdCard({ face }: { face: CardFace }) {
  const [sides, setSides] = useState<{ front: string; back: string; noFace: boolean } | null>(null);
  const [copied, setCopied] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const key = JSON.stringify(face);
  useEffect(() => {
    let on = true;
    Promise.all([drawCard("front", face), drawCard("back", face)])
      .then(([f, b]) => on && setSides({ front: f.toDataURL("image/png"), back: b.toDataURL("image/png"), noFace: !!f.dataset.noFace }))
      .catch((e) => on && setErr(problem(e)));
    return () => { on = false; };
  }, [key]);

  const save = async (side: "front" | "back") => {
    const canvas = await drawCard(side, face);
    canvas.toBlob((b) => b && saveBlob(b, `KORE-ID-${side}.png`), "image/png");
  };
  const about = `${face.name}, KORE ID ${face.koreId}${face.age === null ? "" : `, age ${face.age}`}${face.size ? `, size ${face.size}` : ""}, ${face.membership ?? "Member"} since ${face.since}`;

  if (err) return <p role="alert" className="card">{err}</p>;
  if (!sides) return <p aria-busy="true">Drawing your card…</p>;
  return (
    <>
      <div className="idcards print-page">
        <figure>
          <div style={{ position: "relative" }}>
            <img src={sides.front} alt={`Front of your KORE ID card: ${about}. ${face.qr ? "Its faint code opens your space." : ""}`} />
            {face.proof && <a className="no-print" href={face.proof} target="_blank" rel="noreferrer" aria-label="Fingerprint: your pieces and WhatsApp" style={{ position: "absolute", borderRadius: "50%", left: `${PRINT_BOX.left * 100}%`, top: `${PRINT_BOX.top * 100}%`, width: `${PRINT_BOX.width * 100}%`, height: `${PRINT_BOX.height * 100}%` }} />}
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
