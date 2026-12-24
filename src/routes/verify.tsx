import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { SiteShell } from "@/components/chrome/site-shell";
import { Act, Field } from "@/components/registry/parts";
import { checkPiece, STATUS_LABEL } from "@/lib/registry.functions";

export const Route = createFileRoute("/verify")({
  component: Page,
  validateSearch: (s: Record<string, unknown>): { serial?: string } => (typeof s.serial === "string" ? { serial: s.serial } : {}),
  head: () => ({ meta: [{ title: "Check a piece | KORE" }, { name: "description", content: "Check that a KORE piece is genuine and that the person selling it is its registered owner." }] }),
});

type Result = Awaited<ReturnType<typeof checkPiece>>;

function Page() {
  const start = Route.useSearch().serial ?? "";
  const check = useServerFn(checkPiece);
  const [serial, setSerial] = useState(start);
  const [digits, setDigits] = useState("");
  const [r, setR] = useState<Result | null>(null);
  return (
    <SiteShell><div className="reg">
      <section><div className="wrap split">
        <div>
          <h1>Check a piece</h1>
          <p className="lede">Before you pay for a KORE piece, find out if it is genuine and if the seller really owns it.</p>
          <ol className="steps">
            <li>Read the serial number on the label. It starts with KORE.</li>
            <li>Ask the seller to open the piece in My pieces and press "Prove it is yours".</li>
            <li>Type the 8 digits on their screen. They change every 30 seconds.</li>
          </ol>
        </div>
        <div className="card">
          <Act label="Check" busyLabel="Checking" onSubmit={async () => { setR(null); setR(await check({ data: { serial, digits } })); }}>
            <Field label="Serial number">{(id) => <input id={id} className="mono" required value={serial} autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder="KORE-001-ABC-014" onChange={(e) => setSerial(e.target.value)} />}</Field>
            <Field label="Seller's live code" hint="Leave empty to check only that the number exists.">{(id) => <input id={id} className="mono" inputMode="numeric" autoComplete="off" maxLength={9} placeholder="0000 0000" value={digits} onChange={(e) => setDigits(e.target.value)} />}</Field>
          </Act>
          {r && <Answer r={r} />}
        </div>
      </div></section>
    </div></SiteShell>
  );
}

function Answer({ r }: { r: Result }) {
  const [state, title, text] =
    r.result === "unknown" ? ["stop", "Not in the registry", "KORE never made a piece with this serial number. Check the spelling, then walk away."]
    : r.result === "held" ? ["stop", "Reported missing", "Do not buy this piece. KORE has been told that it was checked."]
    : r.result === "wrong" ? ["stop", "That code does not match", "It may have just changed. Ask for a new one. If it fails again, the seller is not the registered owner."]
    : r.result === "owner" ? ["ok", "Genuine, and the seller owns it", "Ask them to offer it to you in KORE. You accept, KORE approves, and only then is it yours."]
    : ["wait", "This number exists", "That alone proves nothing about the piece in front of you. Ask for the seller's live code."];
  return (
    <div className="pass-verdict" data-state={state} role="status">
      <h2>{title}</h2>
      <p>{text}</p>
      {r.result !== "unknown" && <p className="mono soft">{r.serial}. Number {r.number} of {r.total}. {STATUS_LABEL[r.status]}.</p>}
      {state === "stop" && <Link to="/contact" className="link">Tell KORE about this piece</Link>}
    </div>
  );
}
