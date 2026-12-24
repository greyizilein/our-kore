import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { SiteShell } from "@/components/chrome/site-shell";
import { passportUrl } from "@/components/registry/codes";
import { Engraving, fmtDay, PlainQR, problem } from "@/components/registry/parts";
import { useAuth } from "@/lib/auth/auth-context";
import { getPaper } from "@/lib/registry.functions";

export const Route = createFileRoute("/_authenticated/paper/$kind/$id")({
  component: Page,
  head: () => ({ meta: [{ title: "KORE" }, { name: "robots", content: "noindex" }] }),
});

function Page() {
  const { kind, id } = Route.useParams();
  const { session } = useAuth();
  const load = useServerFn(getPaper);
  const [d, setD] = useState<Awaited<ReturnType<typeof getPaper>> | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const token = session?.access_token;
  useEffect(() => {
    if (!token) return;
    load({ data: { token, kind: kind === "receipt" ? "receipt" : "certificate", id } }).then(setD).catch((e) => setErr(problem(e)));
  }, [token, kind, id]);
  const money = (n: number, c: string) => new Intl.NumberFormat("en-NG", { style: "currency", currency: c }).format(n);

  return (
    <SiteShell><div className="reg"><section><div className="wrap narrow">
      {err && <h1>{err}</h1>}
      {!d && !err && <p aria-busy="true">Preparing your paper…</p>}
      {d && (
        <>
          <div className="row-btns no-print">
            <button className="btn" onClick={() => window.print()}>Save or print</button>
            <Link to="/dashboard" search={{ panel: d.kind === "receipt" ? "orders" : "pieces" }} className="btn ghost">Back to my space</Link>
          </div>
          <article className="paper print-page">
            {d.kind === "certificate" ? (
              <>
                <Engraving seal={d.seal} />
                <p className="paper-brand">KORE</p>
                <h1>Certificate of ownership</h1>
                <p className="paper-name">{d.name}</p>
                <p>KORE ID <span className="mono">{d.koreId}</span>, is the registered owner of</p>
                <p className="paper-name">{d.piece}{d.colorway ? `, ${d.colorway}` : ""}</p>
                <p>Number {d.number} of {d.total}, serial <span className="mono">{d.serial}</span>, since {fmtDay(d.since)}. There will never be more than {d.total}.</p>
                <div className="paper-foot">
                  <div className="pass-qr"><PlainQR value={passportUrl(d.token)} label="QR code that opens the passport" /></div>
                  <p className="soft">True on {fmtDay(d.issued)}. Ownership can change after this date. Scan the code to see the piece today.<br /><span className="mono seal">{d.signature ?? d.seal}</span></p>
                </div>
              </>
            ) : (
              <>
                <p className="paper-brand">KORE</p>
                <h1>Receipt {d.no}</h1>
                <p>{fmtDay(d.date)}. Payment reference <span className="mono">{d.reference}</span></p>
                <p>{d.name}, KORE ID <span className="mono">{d.koreId}</span><br />{[d.address?.address, d.address?.city, d.address?.country].filter(Boolean).join(", ")}</p>
                <table><tbody>
                  {d.items.map((i, k) => <tr key={k}><td>{i.slug}, {i.color}, {i.size}{i.qty > 1 ? `, ${i.qty} pieces` : ""}</td><td className="num">{i.price ? money((i.price * i.qty) / 100, d.currency) : ""}</td></tr>)}
                  <tr className="total"><td>Paid, delivery included</td><td className="num">{money(d.total, d.currency)}</td></tr>
                </tbody></table>
                {d.serials.length > 0 && <p>Numbers registered to this order: <span className="mono">{d.serials.join(", ")}</span></p>}
              </>
            )}
          </article>
        </>
      )}
    </div></section></div></SiteShell>
  );
}
