import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { SiteShell } from "@/components/chrome/site-shell";
import { cover } from "@/components/registry/colour";
import { faceOnly } from "@/components/registry/face";
import { Face, fmtDay, problem } from "@/components/registry/parts";
import { useAuth } from "@/lib/auth/auth-context";
import { readCard } from "@/lib/members.functions";
import { STATUS_LABEL } from "@/lib/registry.functions";
import { whatsappUrl } from "@/lib/whatsapp";

export const Route = createFileRoute("/c")({
  component: Page,
  head: () => ({ meta: [{ title: "KORE card" }, { name: "robots", content: "noindex" }, { name: "referrer", content: "no-referrer" }] }),
});

type Data = Awaited<ReturnType<typeof readCard>>;

function Page() {
  const load = useServerFn(readCard);
  const { session, loading } = useAuth();
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (loading) return;
    // Kept after the #, which browsers never send to any server.
    const [koreId, proof] = window.location.hash.slice(1).split(".");
    if (!koreId || !proof) { setData({ found: false }); return; }
    load({ data: { koreId, proof, token: session?.access_token ?? null } }).then(setData).catch((e) => setErr(problem(e)));
  }, [loading, session?.user?.id]);

  return (
    <SiteShell><div className="reg"><section><div className="wrap narrow">
      {err ? <p role="alert" className="card">{err}</p>
        : !data ? <p role="status">Checking the card…</p>
        : !data.found ? <><h1>This card is not valid</h1><p className="lede">It may have been replaced by its owner, or it is not a KORE card.</p><div className="row-btns"><a className="btn" href={whatsappUrl("Hi KORE, I scanned a card that did not check out.")} target="_blank" rel="noreferrer">Tell KORE on WhatsApp</a></div></>
        : <Card d={data} />}
    </div></section></div></SiteShell>
  );
}

function Card({ d }: { d: Extract<Data, { found: true }> }) {
  // The face alone, as on the card. No face found: the initial stands in.
  const [face, setFace] = useState<string | null>(null);
  useEffect(() => { if (d.avatar) faceOnly(d.avatar).then(setFace).catch(() => setFace(null)); }, [d.avatar]);
  return (
    <div style={cover(d.colour) as React.CSSProperties | undefined}>
      <p className="eyebrow">{d.active ? "Genuine KORE card" : "Card on hold"}</p>
      <div className="cardholder">
        <Face size={96} src={face} name={d.name} />
        <div><h1>{d.name}</h1><p className="mono">{d.koreId}</p><p className="soft">{d.membership}, since {fmtDay(d.since)}</p></div>
      </div>
      <h2>{d.mine ? "Your pieces" : "Pieces"}</h2>
      {d.pieces === null ? <p className="soft">The owner keeps their pieces private.</p>
        : d.pieces.length === 0 ? <p className="soft">No pieces yet.</p>
        : <ul className="owners">{d.pieces.map((p) => <li key={p.serial}><Link to="/p/$token" params={{ token: p.public_token }} className="link mono">{p.serial}</Link><span>{STATUS_LABEL[p.status as keyof typeof STATUS_LABEL] ?? p.status}</span></li>)}</ul>}
      <div className="row-btns">
        <a className="btn" href={whatsappUrl(d.mine ? `Hi KORE, my KORE ID is ${d.koreId}.` : `Hi KORE, I am looking at the card ${d.koreId}.`)} target="_blank" rel="noreferrer">Message KORE on WhatsApp</a>
        {d.mine
          ? <Link to="/dashboard" search={{ panel: "pieces" }} className="btn ghost">Manage my pieces</Link>
          : <Link to="/login" search={{ redirect: "/dashboard", mode: "signin" }} className="btn ghost">This is mine, sign in</Link>}
      </div>
    </div>
  );
}
