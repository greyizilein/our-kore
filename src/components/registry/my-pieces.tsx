import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useState } from "react";
import { cover } from "@/components/registry/colour";
import { LiveCode } from "@/components/registry/live-code";
import { Act, Engraving, Field, fmtDay, naira, problem, shrinkPhotos, useFresh } from "@/components/registry/parts";
import {
  answerOffer, cancelTransfer, getMyPieces, LIFE_STEPS, reportPiece, reportQuality, requestRebuild, requestTransfer, setHeir, STATUS_LABEL,
} from "@/lib/registry.functions";

type Mine = Awaited<ReturnType<typeof getMyPieces>>;
type Piece = Mine["pieces"][number];
type Run = ReturnType<typeof useFresh>["run"];

const KIND = { sale: "Sale", gift: "Gift", inheritance: "Inheritance" } as const;

/** Everything a customer owns, by number, and what they can do with each piece. */
export function MyPiecesPanel({ token }: { token: string }) {
  const load = useServerFn(getMyPieces);
  const answer = useServerFn(answerOffer);
  const { run, dialog } = useFresh();
  const [data, setData] = useState<Mine | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(() => {
    if (!token) return;
    load({ data: { token } }).then((d) => { setData(d); setError(null); }).catch((e) => setError(problem(e)));
  }, [token]);
  useEffect(refresh, [refresh]);

  return (
    <div className="reg">
      {dialog}
      <header className="panel-head">
        <div>
          <h2>My pieces</h2>
          <p className="lede">Everything you own from KORE, by number. Pieces bought with your email arrive here on their own.</p>
        </div>
        <Link to="/dashboard" search={{ panel: "piece" }} className="btn ghost">Add a piece with its code</Link>
      </header>

      {error && <p role="alert" className="card">{error}</p>}
      {!data && !error && <p aria-busy="true">Opening your registry…</p>}
      {data && data.linked > 0 && <p role="status" className="card">{data.linked === 1 ? "One piece was" : `${data.linked} pieces were`} just linked to your space from your purchases.</p>}
      {data && !data.emailConfirmed && <p className="card">Confirm your email to receive pieces you bought as a guest. The link is in your inbox.</p>}

      {data?.offers.map((o) => (
        <article key={o.id} className="card offer">
          <h3>{o.status === "accepted" ? "Waiting for KORE" : `${o.from} is passing you a piece`}</h3>
          <p>{o.member_pieces.piece_name}, {o.member_pieces.colorway}. Number {o.member_pieces.edition_number} of {o.member_pieces.edition_total}. {KIND[o.kind as keyof typeof KIND]}{o.price_ngn ? ` at ${naira(o.price_ngn)}` : ""}.</p>
          {o.note && <p className="soft">"{o.note}"</p>}
          {o.status === "accepted" ? <p className="soft">You accepted. The piece moves to you once KORE approves.</p> : (
            <>
              <p className="soft">Open until {fmtDay(o.expires_at)}. KORE does not hold the money for a sale, so agree on payment with {o.from} first.</p>
              {!data.ready && <p>To accept, confirm your email and phone in <Link to="/dashboard" search={{ panel: "card" }} className="link">My ID card</Link>.</p>}
              <div className="row-btns">
                {data.ready && <Act label="Accept" onSubmit={async () => { await run((t) => answer({ data: { token: t, id: o.id, accept: true } })); refresh(); }} />}
                <Act ghost label="Decline" onSubmit={async () => { await answer({ data: { token, id: o.id, accept: false } }); refresh(); }} />
              </div>
            </>
          )}
        </article>
      ))}

      {data && data.pieces.length === 0 && (
        <div className="card">
          <h3>No pieces yet</h3>
          <p className="soft">When you buy from KORE, your numbered pieces appear here. A piece passed on to you appears once KORE approves it.</p>
        </div>
      )}
      <div className="pieces" style={cover(data?.colour)}>{data?.pieces.map((p) => <PieceCard key={p.id} piece={p} token={token} run={run} ready={data.ready} onChange={refresh} />)}</div>
    </div>
  );
}

type Mode = null | "live" | "pass" | "rebuild" | "quality" | "heir" | "missing";

function PieceCard({ piece: p, token, run, ready, onChange }: { piece: Piece; token: string; run: Run; ready: boolean; onChange: () => void }) {
  const [mode, setMode] = useState<Mode>(null);
  const cancel = useServerFn(cancelTransfer);
  const report = useServerFn(reportPiece);
  const step = LIFE_STEPS.indexOf(p.status);
  const settled = p.status === "owned" && !p.held && !p.rebuild;
  const done = () => { setMode(null); onChange(); };
  const tabs: [Mode, string][] = [
    ...(p.held ? [] : [["live", "Prove it is yours"]] as [Mode, string][]),
    ...(settled ? [["pass", "Pass it on"], ["rebuild", "Ask for a rebuild"]] as [Mode, string][] : []),
    ["heir", p.heir ? "Change heir" : "Name an heir"],
    ["quality", "Report a problem"],
    ...(p.held ? [] : [["missing", "Lost or stolen"]] as [Mode, string][]),
  ];
  return (
    <article className="piece">
      <div className="piece-face">
        <Engraving seal={p.token.split("").map((c) => c.charCodeAt(0).toString(16)).join("").slice(0, 40)} />
        <span className="mono">{p.serial}</span>
        <p className="pass-number num">{p.number}<small> of {p.total}</small></p>
        <p className="pass-name">{p.name}{p.colorway ? `, ${p.colorway}` : ""}</p>
      </div>
      <div className="piece-body">
        <h3>{p.held === "house" ? "On hold by KORE" : p.held ? `Reported ${p.held}` : STATUS_LABEL[p.status]}</h3>
        {step >= 0 && p.status !== "owned" && <div className="meter" aria-label={`Step ${step + 1} of ${LIFE_STEPS.length}`} role="img"><i style={{ width: `${((step + 1) / LIFE_STEPS.length) * 100}%` }} /></div>}
        <p className="soft">
          {p.size ? `Size ${p.size}. ` : ""}Build {p.buildCount}. {p.since ? `Yours since ${fmtDay(p.since)}. ` : ""}{p.paid ? `You paid ${naira(p.paid)}. ` : ""}Scanned {p.scans} time{p.scans === 1 ? "" : "s"}.
          {p.edition ? ` ${p.edition.owned} of ${p.edition.total} are owned.` : ""}
        </p>
        {p.heir && <p className="soft">Heir: {p.heir.heir_name}.</p>}

        {p.transfer && (
          <div className="card">
            <p>{p.transfer.status === "accepted" ? `${p.transfer.to_shown ?? p.transfer.to_email} accepted. KORE now has to approve.` : `Offered to ${p.transfer.to_shown ?? p.transfer.to_email}. Waiting for them until ${fmtDay(p.transfer.expires_at)}.`}</p>
            <Act ghost label="Cancel this" onSubmit={async () => { await cancel({ data: { token, pieceId: p.id } }); onChange(); }} />
          </div>
        )}
        {p.rebuild && <p className="card">{p.rebuild.status === "requested" ? `Rebuild asked for on ${fmtDay(p.rebuild.created_at)}. KORE will contact you to collect the piece.` : p.rebuild.status === "received" ? "KORE has your piece and will start its rebuild." : "Your piece is being rebuilt under the same number."}</p>}
        {p.held && p.held !== "house" && (
          <div className="card"><p>It cannot change hands, and KORE hears about every scan.</p>
            <Act label="I have it back" onSubmit={async () => { await run((t) => report({ data: { token: t, pieceId: p.id, kind: "found" } })); onChange(); }} /></div>
        )}
        {p.reports.slice(0, 2).map((r) => <p key={r.id} className="card"><b>Your report of {fmtDay(r.created_at)}.</b> {r.answer ?? (r.status === "looking" ? "KORE is looking into it." : "KORE has it and will answer here.")}</p>)}

        <div className="row-btns">
          <Link to="/p/$token" params={{ token: p.token }} search={{}} className="btn">Open its record</Link>
          {tabs.map(([m, label]) => <button key={m} type="button" className="btn ghost" aria-expanded={mode === m} onClick={() => setMode(mode === m ? null : m)}>{label}</button>)}
        </div>
        {mode === "live" && <div className="card"><LiveCode token={token} pieceId={p.id} /></div>}
        {mode === "pass" && (ready ? <PassOn p={p} run={run} done={done} /> : <p className="card">First confirm your email and phone in <Link to="/dashboard" search={{ panel: "card" }} className="link">My ID card</Link>. It protects your pieces.</p>)}
        {mode === "heir" && (ready ? <Heir p={p} run={run} done={done} /> : <p className="card">First confirm your email and phone in <Link to="/dashboard" search={{ panel: "card" }} className="link">My ID card</Link>.</p>)}
        {mode === "rebuild" && <Care p={p} token={token} kind="rebuild" done={done} />}
        {mode === "quality" && <Care p={p} token={token} kind="quality" done={done} />}
        {mode === "missing" && <Missing p={p} token={token} done={done} />}

        <details><summary>Its life</summary>
          <ul className="life">{p.events.map((e, i) => <li key={i}><div><p>{e.note}</p><time dateTime={e.created_at}>{fmtDay(e.created_at)}</time></div></li>)}</ul>
        </details>
      </div>
    </article>
  );
}

function PassOn({ p, run, done }: { p: Piece; run: Run; done: () => void }) {
  const send = useServerFn(requestTransfer);
  const [kind, setKind] = useState<keyof typeof KIND>("sale");
  const [to, setTo] = useState("");
  const [price, setPrice] = useState("");
  const [note, setNote] = useState("");
  return (
    <div className="card">
      <p className="soft">They accept, KORE approves, and only then does it move. At that moment your access and every code you have for it stop.</p>
      <Act label="Offer it" onSubmit={async () => {
        await run((t) => send({ data: { token: t, pieceId: p.id, to, kind, priceNgn: kind === "sale" ? Number(price.replace(/[^\d.]/g, "")) : null, note } }));
        done();
      }}>
        <fieldset className="seg"><legend className="sr-only">How it changes hands</legend>
          {(Object.keys(KIND) as (keyof typeof KIND)[]).map((k) => <label key={k}><input type="radio" name={`kind-${p.id}`} checked={kind === k} onChange={() => setKind(k)} />{KIND[k]}</label>)}
        </fieldset>
        <Field label="New owner's email or KORE ID">{(id) => <input id={id} required value={to} autoComplete="off" onChange={(e) => setTo(e.target.value)} />}</Field>
        {kind === "sale" && <Field label="Price you agreed, in naira" hint="Only you, the new owner and KORE see it.">{(id) => <input id={id} inputMode="numeric" required value={price} onChange={(e) => setPrice(e.target.value)} />}</Field>}
        <Field label="Note">{(id) => <textarea id={id} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
      </Act>
    </div>
  );
}

function Heir({ p, run, done }: { p: Piece; run: Run; done: () => void }) {
  const save = useServerFn(setHeir);
  const [name, setName] = useState(p.heir?.heir_name ?? "");
  const [email, setEmail] = useState(p.heir?.heir_email ?? "");
  return (
    <div className="card">
      <p className="soft">The person this piece should go to one day. Nothing moves now, and they are not told. KORE still checks and approves when the time comes.</p>
      <Act label="Save heir" onSubmit={async () => { await run((t) => save({ data: { token: t, pieceId: p.id, name, email } })); done(); }}>
        <Field label="Their name">{(id) => <input id={id} required value={name} onChange={(e) => setName(e.target.value)} />}</Field>
        <Field label="Their email">{(id) => <input id={id} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
      </Act>
      {p.heir && <Act ghost label="Remove heir" onSubmit={async () => { await run((t) => save({ data: { token: t, pieceId: p.id, remove: true } })); done(); }} />}
    </div>
  );
}

function Care({ p, token, kind, done }: { p: Piece; token: string; kind: "rebuild" | "quality"; done: () => void }) {
  const rebuild = useServerFn(requestRebuild);
  const quality = useServerFn(reportQuality);
  const [text, setText] = useState("");
  const [files, setFiles] = useState<FileList | null>(null);
  return (
    <div className="card">
      <p className="soft">{kind === "rebuild" ? "Damaged pieces are not replaced. They come back to the atelier and are rebuilt from new under the same number." : "Tell KORE what is wrong. The answer appears here."}</p>
      <Act label={kind === "rebuild" ? "Send it back to KORE" : "Send report"} busyLabel="Sending" onSubmit={async () => {
        const photos = await shrinkPhotos(files);
        await (kind === "rebuild" ? rebuild : quality)({ data: { token, pieceId: p.id, description: text, photos } });
        done();
      }}>
        <Field label={kind === "rebuild" ? "What happened to the piece?" : "What is wrong?"}>{(id) => <textarea id={id} rows={3} required minLength={10} value={text} onChange={(e) => setText(e.target.value)} />}</Field>
        <Field label="Photos" hint="Up to 4. Only you and KORE can open them.">{(id) => <input id={id} type="file" accept="image/*" multiple onChange={(e) => setFiles(e.target.files)} />}</Field>
      </Act>
    </div>
  );
}

function Missing({ p, token, done }: { p: Piece; token: string; done: () => void }) {
  const report = useServerFn(reportPiece);
  const [kind, setKind] = useState<"lost" | "stolen">("lost");
  const [detail, setDetail] = useState("");
  return (
    <div className="card">
      <p className="soft">This freezes the piece at once. Its record will warn anyone who scans it, and it cannot change hands until you say you have it back.</p>
      <Act label="Freeze this piece" onSubmit={async () => { await report({ data: { token, pieceId: p.id, kind, detail } }); done(); }}>
        <fieldset className="seg"><legend className="sr-only">What happened</legend>
          <label><input type="radio" name={`m-${p.id}`} checked={kind === "lost"} onChange={() => setKind("lost")} />Lost</label>
          <label><input type="radio" name={`m-${p.id}`} checked={kind === "stolen"} onChange={() => setKind("stolen")} />Stolen</label>
        </fieldset>
        <Field label="Where and when">{(id) => <textarea id={id} rows={2} value={detail} onChange={(e) => setDetail(e.target.value)} />}</Field>
      </Act>
    </div>
  );
}
