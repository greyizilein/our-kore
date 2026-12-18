import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useState } from "react";
import { PieceBarcode, PieceQR, passportUrl } from "@/components/registry/codes";
import {
  cancelTransfer,
  getMyPieces,
  LIFE_STEPS,
  requestRebuild,
  requestTransfer,
  STATUS_LABEL,
  type PieceStatus,
} from "@/lib/registry.functions";

type Mine = Awaited<ReturnType<typeof getMyPieces>>;
type Piece = Mine["pieces"][number];

function fmt(d: string) {
  return new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

/** The owner's registry: every piece they hold, its codes, its life, and what they can do with it. */
export function MyPiecesPanel({ token }: { token: string }) {
  const load = useServerFn(getMyPieces);
  const [data, setData] = useState<Mine | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(() => {
    if (!token) return;
    load({ data: { token } })
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch((e) =>
        setError(
          /relation|does not exist|schema cache/i.test(String(e?.message))
            ? "The registry is being set up. Your pieces will appear here as soon as it opens."
            : e?.message || "Could not load your pieces.",
        ),
      );
  }, [token]);

  useEffect(refresh, [refresh]);

  return (
    <div className="house" style={{ background: "transparent" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "end", gap: 16, flexWrap: "wrap" }}>
        <div>
          <p className="kicker">Registry</p>
          <h2 style={{ fontSize: "clamp(2rem,3.4vw,3rem)", marginTop: 6 }}>My pieces</h2>
          <p className="lede" style={{ marginTop: 10, fontSize: "1.05rem" }}>
            Everything you own from KORE, by number. Pieces bought with your email arrive here on their own.
          </p>
        </div>
        <Link to="/dashboard" search={{ panel: "piece" } as any} className="btn ghost">
          Add a piece with its code
        </Link>
      </div>

      {data && data.linked > 0 && (
        <p className="card" style={{ marginTop: 20 }}>
          {data.linked === 1 ? "One piece was" : `${data.linked} pieces were`} just linked to your space from your purchases.
        </p>
      )}
      {error && (
        <p className="card" style={{ marginTop: 20 }}>
          {error}
        </p>
      )}
      {!data && !error && <p style={{ marginTop: 24 }}>Opening your registry…</p>}
      {data && data.pieces.length === 0 && (
        <div className="card" style={{ marginTop: 24 }}>
          <h3>No pieces yet</h3>
          <p style={{ marginTop: 8, color: "var(--h-muted)" }}>
            When you buy from KORE, your numbered pieces appear here with their codes. A piece passed on to you appears
            once KORE approves the transfer.
          </p>
          <Link to="/product/$slug" params={{ slug: "formme-i-full-set" }} className="btn" style={{ marginTop: 16 }}>
            Order FORMME I
          </Link>
        </div>
      )}

      <div style={{ display: "grid", gap: 28, marginTop: 28 }}>
        {data?.pieces.map((p) => <PieceCard key={p.id} piece={p} token={token} onChange={refresh} />)}
      </div>
    </div>
  );
}

function PieceCard({ piece: p, token, onChange }: { piece: Piece; token: string; onChange: () => void }) {
  const [mode, setMode] = useState<null | "transfer" | "rebuild">(null);
  const stepIx = LIFE_STEPS.indexOf(p.status as PieceStatus);
  const url = passportUrl(p.token);

  return (
    <article className="card" style={{ padding: 0, overflow: "hidden" }}>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gap: 0 }} className="mp-grid">
        <div className="passport" style={{ borderRadius: 0 }}>
          <div className="row">
            <span className="label">KORE registry</span>
            <span className="mono">{p.serial}</span>
          </div>
          <div className="row" style={{ alignItems: "end" }}>
            <div>
              <div className="label">
                {p.name} · {p.colorway}
              </div>
              <div className="big num">
                {p.number}
                <span style={{ fontSize: "0.45em", color: "#a3adb9" }}> / {p.total}</span>
              </div>
            </div>
            <div className="qr">
              <PieceQR token={p.token} />
            </div>
          </div>
          <div className="bar">
            <PieceBarcode serial={p.serial} />
          </div>
          <div className="row label">
            <span>Private code</span>
            <span className="mono" style={{ color: "#f3f1ec" }}>
              {p.code}
            </span>
          </div>
        </div>

        <div style={{ padding: "clamp(18px,2vw,28px)", display: "grid", gap: 14, alignContent: "start" }}>
          <div>
            <p className="kicker">{STATUS_LABEL[p.status as PieceStatus]}</p>
            <p style={{ marginTop: 4, color: "var(--h-muted)" }}>
              {p.size ? `Size ${p.size}. ` : ""}
              Build {p.buildCount}. Scanned {p.scans} time{p.scans === 1 ? "" : "s"}.
              {p.edition ? ` ${p.edition.owned} of ${p.edition.total} now owned.` : ""}
            </p>
          </div>
          {stepIx >= 0 && (
            <div className="meter" style={{ background: "var(--h-line)" }} aria-label={`Step ${stepIx + 1} of ${LIFE_STEPS.length}`}>
              <i style={{ width: `${((stepIx + 1) / LIFE_STEPS.length) * 100}%`, background: "var(--h-accent)" }} />
            </div>
          )}
          <ul className="life" style={{ maxHeight: 220, overflowY: "auto" }}>
            {p.events.slice(-5).map((e: any, i: number) => (
              <li key={i}>
                <div>
                  <p>{e.note}</p>
                  <time dateTime={e.created_at}>{fmt(e.created_at)}</time>
                </div>
              </li>
            ))}
          </ul>
          {p.transfer && (
            <p className="card" style={{ background: "var(--h-bg)" }}>
              Transfer to {p.transfer.to_email} is waiting for KORE's approval.
            </p>
          )}
          {p.rebuild && (
            <p className="card" style={{ background: "var(--h-bg)" }}>
              Rebuild requested on {fmt(p.rebuild.created_at)}. KORE will contact you to collect the piece.
            </p>
          )}
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <a href={url} className="btn ghost">
              Open passport
            </a>
            {p.status === "owned" && !p.rebuild && (
              <>
                <button type="button" className="btn ghost" onClick={() => setMode(mode === "transfer" ? null : "transfer")}>
                  Pass it on
                </button>
                <button type="button" className="btn ghost" onClick={() => setMode(mode === "rebuild" ? null : "rebuild")}>
                  Request a rebuild
                </button>
              </>
            )}
            {p.transfer && <CancelTransfer token={token} pieceId={p.id} onDone={onChange} />}
          </div>
          {mode === "transfer" && <TransferForm token={token} pieceId={p.id} onDone={() => (setMode(null), onChange())} />}
          {mode === "rebuild" && <RebuildForm token={token} pieceId={p.id} onDone={() => (setMode(null), onChange())} />}
        </div>
      </div>
      <style>{`@media (max-width: 760px){ .mp-grid{ grid-template-columns: 1fr !important; } }`}</style>
    </article>
  );
}

function CancelTransfer({ token, pieceId, onDone }: { token: string; pieceId: string; onDone: () => void }) {
  const cancel = useServerFn(cancelTransfer);
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="btn ghost"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await cancel({ data: { token, pieceId } });
          onDone();
        } finally {
          setBusy(false);
        }
      }}
    >
      Cancel the transfer
    </button>
  );
}

function TransferForm({ token, pieceId, onDone }: { token: string; pieceId: string; onDone: () => void }) {
  const send = useServerFn(requestTransfer);
  const [email, setEmail] = useState("");
  const [price, setPrice] = useState("");
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form
      style={{ display: "grid", gap: 12 }}
      onSubmit={async (e) => {
        e.preventDefault();
        setErr(null);
        setBusy(true);
        try {
          await send({ data: { token, pieceId, toEmail: email, priceNgn: price ? Number(price.replace(/[^\d.]/g, "")) : null, note } });
          onDone();
        } catch (x: any) {
          setErr(x?.message || "Could not send the request.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <p style={{ color: "var(--h-muted)" }}>
        KORE checks every transfer. Once approved, the piece moves to the new owner's space with a new private code, and
        your code stops working.
      </p>
      <div className="field">
        <label htmlFor={`to-${pieceId}`}>New owner's email</label>
        <input id={`to-${pieceId}`} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor={`price-${pieceId}`}>Agreed price in naira, if it is a sale</label>
        <input id={`price-${pieceId}`} inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor={`note-${pieceId}`}>Note for KORE</label>
        <textarea id={`note-${pieceId}`} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
        {err && <p className="err">{err}</p>}
      </div>
      <button className="btn" disabled={busy}>
        {busy ? "Sending…" : "Ask KORE to approve"}
      </button>
    </form>
  );
}

function RebuildForm({ token, pieceId, onDone }: { token: string; pieceId: string; onDone: () => void }) {
  const send = useServerFn(requestRebuild);
  const [text, setText] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form
      style={{ display: "grid", gap: 12 }}
      onSubmit={async (e) => {
        e.preventDefault();
        setErr(null);
        setBusy(true);
        try {
          await send({ data: { token, pieceId, description: text } });
          onDone();
        } catch (x: any) {
          setErr(x?.message || "Could not send the request.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <p style={{ color: "var(--h-muted)" }}>
        Damaged pieces are not replaced. They come back to the atelier and are rebuilt from new under the same number.
      </p>
      <div className="field">
        <label htmlFor={`rb-${pieceId}`}>What happened to the piece?</label>
        <textarea id={`rb-${pieceId}`} rows={3} required value={text} onChange={(e) => setText(e.target.value)} />
        {err && <p className="err">{err}</p>}
      </div>
      <button className="btn" disabled={busy}>
        {busy ? "Sending…" : "Send it back to KORE"}
      </button>
    </form>
  );
}
