import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useState } from "react";
import { ColourPicker, cover } from "@/components/registry/colour";
import { codeLines, textSeal } from "@/components/registry/engraving";
import { savePicture } from "@/components/registry/keepsake";
import { Act, Engraving, Face, fmtDay, problem } from "@/components/registry/parts";
import { getMyCard } from "@/lib/members.functions";
import { getMyPieces, STATUS_LABEL } from "@/lib/registry.functions";

type Card = Awaited<ReturnType<typeof getMyCard>>;
type Pieces = Awaited<ReturnType<typeof getMyPieces>>["pieces"];

/**
 * One passport per owner: who they are, and every piece they own. What a piece
 * is made of and how to care for it live on that piece's own record.
 */
export function MyPassportPanel({ token }: { token: string }) {
  const loadCard = useServerFn(getMyCard), loadPieces = useServerFn(getMyPieces);
  const [c, setC] = useState<Card | null>(null);
  const [pieces, setPieces] = useState<Pieces>([]);
  const [err, setErr] = useState<string | null>(null);
  const refresh = useCallback(() => {
    if (!token) return;
    Promise.all([loadCard({ data: { token } }), loadPieces({ data: { token } })])
      .then(([card, mine]) => { setPieces([...mine.pieces].sort((a, b) => (a.since ?? "").localeCompare(b.since ?? "") || a.serial.localeCompare(b.serial))); setC(card); setErr(null); })
      .catch((e) => setErr(problem(e)));
  }, [token]);
  useEffect(refresh, [refresh]);

  if (err) return <div className="reg"><p role="alert" className="card">{err}</p></div>;
  if (!c) return <div className="reg"><p aria-busy="true">Opening your passport…</p></div>;
  const seal = textSeal(c.koreId);
  const count = `${pieces.length} ${pieces.length === 1 ? "piece" : "pieces"}`;
  const [l1, l2] = codeLines(`P<KORE<${c.username ?? c.name ?? ""}`, `${c.koreId}<${pieces.length}<${new Date(c.since).getFullYear()}`);

  return (
    <div className="reg">
      <header className="panel-head"><div><h2>My passport</h2><p className="lede">You, and every piece you own. Only you see this page.</p></div></header>
      <article className="pass print-page" style={cover(c.colour)} aria-label="Your KORE passport">
        <div className="pass-id">
          <Engraving seal={seal} />
          <div className="pass-head"><span>KORE</span><span className="mono">Passport</span></div>
          <div className="pass-owner">
            <Face src={c.avatar} name={c.username ?? c.name} size={132} />
            <dl>
              {c.username && <div><dt>Username</dt><dd>@{c.username}</dd></div>}
              {c.name && <div><dt>Name</dt><dd>{c.name}</dd></div>}
              <div><dt>KORE ID</dt><dd className="mono">{c.koreId}</dd></div>
              <div><dt>With KORE since</dt><dd>{fmtDay(c.since)}</dd></div>
              {c.tier && <div><dt>Membership</dt><dd className="cap">{c.tier}</dd></div>}
            </dl>
          </div>
          <div className="pass-lines mono" aria-hidden><span>{l1}</span><span>{l2}</span></div>
        </div>
        <div className="pass-piece">
          <div className="pass-head"><span>{count}</span><span className="mono">Registered to {c.koreId}</span></div>
          {pieces.length === 0 ? <p className="pass-name">Your first piece will be entered here.</p> : (
            <ol className="holdings">
              {pieces.map((p) => (
                <li key={p.id}>
                  <Link to="/p/$token" params={{ token: p.token }} search={{}}>
                    <span className="hold-no num">{p.number}<small> of {p.total}</small></span>
                    <span className="hold-name">{p.name}{p.colorway ? `, ${p.colorway}` : ""}<small className="mono">{p.serial}</small></span>
                    <span className="hold-when">{p.held ? (p.held === "house" ? "On hold" : `Reported ${p.held}`) : p.status === "owned" ? (p.since ? `Since ${new Date(p.since).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}` : "") : p.status === "assigned" ? "Reserved for you" : STATUS_LABEL[p.status]}</span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </div>
      </article>
      <ColourPicker token={token} value={c.colour} onChange={(colour) => setC({ ...c, colour })} />
      <div className="row-btns no-print">
        <Act label="Save to this phone" onSubmit={() => savePicture({
          kicker: "Passport", big: c.username ? `@${c.username}` : c.name ?? c.koreId, small: count, avatar: c.avatar, seal, fileName: "KORE-passport", vars: cover(c.colour),
          lines: [["KORE ID", c.koreId], ["With KORE since", fmtDay(c.since)]], foot: [l1, l2],
          list: pieces.map((p) => [`${p.number} of ${p.total}`, `${p.name}${p.colorway ? `, ${p.colorway}` : ""}`]),
        })} />
        <button className="btn ghost" onClick={() => window.print()}>Print</button>
        <Link to="/dashboard" search={{ panel: "pieces" }} className="btn ghost">Manage my pieces</Link>
      </div>
      {!c.username && <p className="soft gap">Add a username in <Link to="/dashboard" search={{ panel: "card" }} className="link">My card</Link> and a picture in <Link to="/dashboard" search={{ panel: "account" }} className="link">Account</Link> to complete it.</p>}
    </div>
  );
}
