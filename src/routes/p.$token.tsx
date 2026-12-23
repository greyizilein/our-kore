import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { SiteShell } from "@/components/chrome/site-shell";
import { PieceBarcode, passportUrl } from "@/components/registry/codes";
import { cover } from "@/components/registry/colour";
import { codeLines } from "@/components/registry/engraving";
import { savePicture } from "@/components/registry/keepsake";
import { LiveCode } from "@/components/registry/live-code";
import { Engraving, Face, fmtDay, naira, PlainQR, problem } from "@/components/registry/parts";
import { useAuth } from "@/lib/auth/auth-context";
import { checkSignature } from "@/lib/check-signature";
import { getPassport, LIFE_STEPS, STATUS_LABEL } from "@/lib/registry.functions";

export const Route = createFileRoute("/p/$token")({
  component: Passport,
  validateSearch: (s: Record<string, unknown>): { live?: string } => (typeof s.live === "string" ? { live: s.live } : {}),
  head: () => ({
    meta: [
      { title: "KORE piece record" },
      { name: "description", content: "The registry record of one numbered KORE piece." },
      { name: "robots", content: "noindex" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
});

type Data = Awaited<ReturnType<typeof getPassport>>;
type Found = Extract<Data, { found: true }>;

export const VIA: Record<string, string> = {
  purchase: "Bought from KORE", transfer: "Sold on, approved by KORE", claim: "Claimed with its code",
  gift: "Given, approved by KORE", inheritance: "Passed down, approved by KORE", legacy: "Registered",
};

function Passport() {
  const { token } = Route.useParams();
  const { live } = Route.useSearch();
  const { session, loading } = useAuth();
  const load = useServerFn(getPassport);
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [signed, setSigned] = useState<"checking" | "yes" | "no">("checking");

  useEffect(() => {
    if (loading) return;
    let on = true;
    load({ data: { ref: token, authToken: session?.access_token ?? null, live: live ?? null } })
      .then(async (d) => {
        if (!on) return;
        setData(d);
        const ok = d.found && d.record ? await checkSignature(d.record, { serial: d.serial, status: d.status, seal: d.seal }) : false;
        if (on) setSigned(ok ? "yes" : "no");
      })
      .catch((e) => on && setError(problem(e)));
    return () => { on = false; };
  }, [token, live, loading, session?.user?.id]);

  if (error || (data && !data.found)) {
    return (
      <SiteShell><div className="reg"><section><div className="wrap narrow">
        <h1>{error ? "The registry is out of reach right now." : "This code is not in the KORE registry."}</h1>
        <p className="lede">{error ?? "Every genuine KORE piece opens a record here. If you scanned a label and landed on this page, the piece may not be ours. Tell us where you found it and we will look into it."}</p>
        <div className="row-btns"><Link to="/contact" className="btn">Report a piece</Link></div>
      </div></section></div></SiteShell>
    );
  }
  if (!data) return <SiteShell><div className="reg"><section aria-busy="true"><div className="wrap narrow"><h1>Opening the record…</h1></div></section></div></SiteShell>;
  return <SiteShell><div className="reg"><Record d={data as Found} signed={signed} authToken={session?.access_token ?? ""} /></div></SiteShell>;
}

function Record({ d, signed, authToken }: { d: Found; signed: "checking" | "yes" | "no"; authToken: string }) {
  const [showLive, setShowLive] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const full = d.view === "owner" || d.view === "house" ? d : null;
  const more = d.view === "public" ? null : d;
  const holder = full?.holder ?? null;
  const face = holder ? { src: holder.avatar, name: holder.username ?? holder.name } : d.owner ? { src: d.owner.avatar, name: d.owner.username } : null;
  const [l1, l2] = codeLines(`P<KORE<${d.serial.replace(/^KORE-/, "")}`, `${holder?.koreId ?? ""}<${d.seal.slice(0, 20)}`);

  const verdict = d.held ? ["Reported missing", "Do not buy this piece. KORE has been told it was scanned."]
    : !d.sealed ? ["Being checked", "This record does not carry KORE's full signature right now. Message the house before you rely on it."]
    : d.live === "ok" ? ["Genuine, and with its owner", "The registered owner is showing you this piece now."]
    : d.live === "expired" ? ["That live code has run out", "Ask the owner to show it again. A screenshot always runs out."]
    : d.status === "available" ? ["Registered, not sold", "This number exists but KORE has not sold it yet."]
    : d.view === "owner" ? ["Yours", "Only you see this page in full."]
    : ["Genuine KORE number", "A label can be copied. If you are buying, ask the owner for their live code."];

  return (
    <>
      <section className="pass-top"><div className="wrap">
        <div className="pass-verdict" data-state={d.held || !d.sealed || d.live === "expired" ? "stop" : "ok"} role="status">
          <h1>{verdict[0]}</h1>
          <p className="lede">{verdict[1]}</p>
        </div>

        <article className="pass piece-record print-page" style={cover(d.colour)} aria-label="Piece record">
          <div className="pass-id">
            <Engraving seal={d.seal} />
            <div className="pass-head"><span>KORE</span><span className="mono">{d.serial}</span></div>
            <div className="pass-mid">
              <p className="pass-number num">{d.number}<small> of {d.total}</small></p>
              <p className="pass-name">{more ? `${more.name}${more.colorway ? `, ${more.colorway}` : ""}` : `One of ${d.total}. There will never be more.`}</p>
            </div>
            <div className="pass-by">
              {face ? <><Face src={face.src} name={face.name} size={44} /><p><small>{holder?.since ? `With its owner since ${fmtDay(holder.since)}` : "With its owner"}</small>{d.owner || holder?.username ? `@${holder?.username ?? d.owner?.username}` : face.name}</p></>
                : <p>{d.status === "available" ? "No owner yet." : "This piece has an owner. They have chosen to stay private."}</p>}
            </div>
          </div>
          <div className="pass-piece">
            <div className="pass-head"><span>Piece record</span><span className="mono">{STATUS_LABEL[d.status]}</span></div>
            {full ? (
              <dl className="pass-facts">
                {([["Size", full.size], ["Material", full.material], ["Composition", full.composition], ["Made", full.made && fmtDay(full.made)], ["Build", String(full.buildCount)], ["In circulation", full.edition ? String(full.edition.total - full.edition.retired) : null], ["You paid", d.view === "owner" && full.paid ? naira(full.paid) : null], ["Scans", String(full.scans)]] as [string, string | null][])
                  .filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
              </dl>
            ) : <p className="pass-name">What it is made of, its size and its price are for its owner only.</p>}
            <div className="pass-codes">
              {full && <div className="pass-qr"><PlainQR value={passportUrl(full.token)} label="QR code that opens this record" /></div>}
              <div className="pass-bar"><PieceBarcode serial={d.serial} /></div>
            </div>
          </div>
        </article>

        {d.view === "owner" && (
          <div className="no-print">
            <div className="row-btns">
              {!d.held && <button className="btn" onClick={() => setShowLive((x) => !x)}>{showLive ? "Hide live code" : "Prove it is yours"}</button>}
              <button className="btn ghost" onClick={() => savePicture({
                kicker: "Piece record", big: `${d.number} of ${d.total}`, small: `${d.name}${d.colorway ? `, ${d.colorway}` : ""}`, avatar: holder?.avatar, seal: d.seal, qr: passportUrl(d.token), fileName: d.serial, vars: cover(d.colour),
                lines: [["Owner", holder?.username ? `@${holder.username}` : holder?.name ?? ""], ["KORE ID", holder?.koreId ?? ""], ["Owner since", holder?.since ? fmtDay(holder.since) : ""], ["Serial", d.serial]], foot: [l1, l2],
              }).catch((e) => setNote(problem(e)))}>Save to this phone</button>
              <button className="btn ghost" onClick={() => window.print()}>Print</button>
              <Link to="/paper/$kind/$id" params={{ kind: "certificate", id: d.pieceId }} className="btn ghost">Certificate</Link>
              <Link to="/dashboard" search={{ panel: "passport" }} className="btn ghost">My passport</Link>
              <Link to="/dashboard" search={{ panel: "pieces" }} className="btn ghost">Pass on, repair or report</Link>
            </div>
            {note && <p role="alert" className="err">{note}</p>}
            {showLive && <div className="card"><LiveCode token={authToken} pieceId={d.pieceId} /></div>}
          </div>
        )}
        {d.view === "public" && !d.held && d.status !== "available" && (
          <div className="row-btns no-print"><Link to="/verify" search={{ serial: d.serial }} className="btn">Check the seller's live code</Link></div>
        )}
      </div></section>

      <section><div className="wrap split">
        <div>
          <h2>Why you can trust this page</h2>
          <p className="lede">Your own device checks these. It does not have to take our word for it.</p>
        </div>
        <ul className="proofs">
          <li data-ok={signed === "yes" || undefined}><b>{signed === "checking" ? "Checking the signature" : signed === "yes" ? "Signed by KORE" : "Signature not confirmed"}</b><span>{signed === "yes" ? "The signature matches KORE's public key." : signed === "checking" ? "One moment." : "Your device could not confirm it."}</span></li>
          <li data-ok={d.sealed || undefined}><b>{d.sealed ? "History unbroken" : "History not confirmed"}</b><span>{d.entries} {d.entries === 1 ? "entry" : "entries"}, each locked to the one before.</span></li>
          <li data-ok={d.live === "ok" || undefined}><b>{d.live === "ok" ? "Owner is present" : "Owner not checked"}</b><span>{d.live === "ok" ? "Their live code matched." : "Only a live code proves who holds the piece."}</span></li>
          <li className="wide"><b>Seal</b><span className="mono seal">{d.seal || "None yet"}</span></li>
        </ul>
      </div></section>

      {more && (
        <>
          <section><div className="wrap">
            <h2>Its life</h2>
            <ol className="stamps">
              {more.events.map((e, i) => (
                <li key={e.hash} style={{ ["--tilt" as string]: `${(parseInt(e.hash.slice(0, 2), 16) % 9) - 4}deg` }}>
                  <span className="mono">{String(i + 1).padStart(2, "0")}</span>
                  <p>{e.note}</p>
                  <time dateTime={e.created_at}>{fmtDay(e.created_at)}</time>
                </li>
              ))}
            </ol>
            {LIFE_STEPS.includes(d.status) && d.status !== "owned" && <p className="soft">Now: {STATUS_LABEL[d.status].toLowerCase()}.</p>}
          </div></section>
          <section><div className="wrap split">
            <div><h2>Owners</h2><p className="lede">Shown by initials only. KORE approves every change.</p></div>
            <ol className="owners">
              {more.lineage.length === 0 && <li>No owner yet.</li>}
              {more.lineage.map((o) => (
                <li key={o.n}><b>{o.who}</b><span>{VIA[o.via] ?? o.via}</span><span className="num soft">{fmtDay(o.since)}{o.until ? ` to ${fmtDay(o.until)}` : " to today"}</span></li>
              ))}
            </ol>
          </div></section>
          {full?.care && <section><div className="wrap split"><h2>Care</h2><p className="lede">{full.care}</p></div></section>}
        </>
      )}
    </>
  );
}
