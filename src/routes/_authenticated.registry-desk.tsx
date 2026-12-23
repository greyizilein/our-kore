import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useMemo, useState } from "react";
import { SiteHeader } from "@/components/chrome/site-header";
import { DeskCustomers, DeskHome, DeskLog, DeskMessages, DeskPacking } from "@/components/registry/desk";
import { Act, Field, fmtDay } from "@/components/registry/parts";
import { PieceBarcode, PieceQR } from "@/components/registry/codes";
import { useAuth } from "@/lib/auth/auth-context";
import { adminWhoAmI } from "@/lib/admin.functions";
import {
  adminAnswerQuality,
  adminDecideTransfer,
  adminListEditions,
  adminListRegistry,
  adminListRequests,
  adminOpenEdition,
  adminPrintCodes,
  adminSetPieceStatus,
  adminUpdateRebuild,
  STATUS_LABEL,
  type PieceStatus,
} from "@/lib/registry.functions";

export const Route = createFileRoute("/_authenticated/registry-desk")({
  component: RegistryDesk,
  head: () => ({ meta: [{ title: "Registry desk | KORE" }, { name: "robots", content: "noindex" }] }),
});

type Tab = "home" | "customers" | "pieces" | "packing" | "requests" | "editions" | "messages" | "log";
const TABS: [Tab, string][] = [["home", "Today"], ["customers", "Customers"], ["pieces", "Pieces"], ["packing", "Packing"], ["requests", "Transfers and care"], ["editions", "Editions"], ["messages", "Messages"], ["log", "Log"]];

function RegistryDesk() {
  const { session } = useAuth();
  const token = session?.access_token ?? "";
  const who = useServerFn(adminWhoAmI);
  const [admin, setAdmin] = useState<boolean | null>(null);
  const [tab, setTab] = useState<Tab>("home");
  const [editionFilter, setEditionFilter] = useState<string>("");

  useEffect(() => {
    if (!token) return;
    who({ data: { token } })
      .then((r) => setAdmin(r.admin))
      .catch(() => setAdmin(false));
  }, [token]);

  return (
    <div className="reg" style={{ minHeight: "100svh" }}>
      <SiteHeader />
      <div className="wrap no-print" style={{ paddingTop: 96, paddingBottom: 64 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "end", gap: 16, flexWrap: "wrap" }}>
          <div>
            <p className="kicker">Admin</p>
            <h1 style={{ fontSize: "clamp(2.2rem,4vw,3.4rem)", marginTop: 6 }}>Registry desk</h1>
            <p className="lede" style={{ marginTop: 8 }}>
              Who bought what, what needs you, and every piece from its first number to its next owner.
            </p>
          </div>
          <Link to="/admin" className="btn ghost">
            Back to the admin console
          </Link>
        </div>

        {admin === false && (
          <p className="card" style={{ marginTop: 28 }}>
            This desk is for the KORE team. Sign in with an admin account.
          </p>
        )}
        {admin === null && <p style={{ marginTop: 28 }}>Checking your access…</p>}
        {admin && (
          <>
            <div role="tablist" style={{ display: "flex", gap: 8, marginTop: 28, flexWrap: "wrap" }}>
              {TABS.map(([t, label]) => (
                <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? "btn" : "btn ghost"} onClick={() => setTab(t)}>{label}</button>
              ))}
            </div>
            <div style={{ marginTop: 28 }}>
              {tab === "home" && <DeskHome token={token} />}
              {tab === "customers" && <DeskCustomers token={token} />}
              {tab === "packing" && <DeskPacking token={token} />}
              {tab === "messages" && <DeskMessages token={token} />}
              {tab === "log" && <DeskLog token={token} />}
              {tab === "editions" && (
                <Editions token={token} onOpen={(id) => (setEditionFilter(id), setTab("pieces"))} />
              )}
              {tab === "pieces" && <Pieces token={token} editionFilter={editionFilter} setEditionFilter={setEditionFilter} />}
              {tab === "requests" && <Requests token={token} />}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// --- Editions -----------------------------------------------------------------

function Editions({ token, onOpen }: { token: string; onOpen: (id: string) => void }) {
  const list = useServerFn(adminListEditions);
  const open = useServerFn(adminOpenEdition);
  const [rows, setRows] = useState<any[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    productSlug: "",
    productNumber: "001",
    name: "",
    collection: "",
    colorway: "",
    total: "",
    material: "",
    colourCode: "",
  });
  const refresh = useCallback(() => {
    list({ data: { token } }).then(setRows).catch((e) => setErr(e.message));
  }, [token]);
  useEffect(refresh, [refresh]);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <div className="split" style={{ alignItems: "start" }}>
      <div style={{ display: "grid", gap: 12 }}>
        {rows.length === 0 && !err && <p className="card">No editions yet. Open the first one to mint its numbered pieces.</p>}
        {err && <p className="card">{err}</p>}
        {rows.map((e) => (
          <button key={e.id} className="card lift" style={{ textAlign: "left" }} onClick={() => onOpen(e.id)}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
              <strong>
                {e.name} · {e.colorway}
              </strong>
              <span className="mono">{e.colour_code}</span>
            </div>
            <p style={{ color: "var(--reg-muted)", marginTop: 6 }} className="num">
              {e.total} pieces, locked. {e.counts?.owned ?? 0} sold, {e.counts?.unsold ?? e.total} waiting,{" "}
              {e.counts?.retired ?? 0} retired.
            </p>
          </button>
        ))}
      </div>
      <form
        className="card"
        style={{ display: "grid", gap: 12 }}
        onSubmit={async (ev) => {
          ev.preventDefault();
          setErr(null);
          if (!confirm(`Open ${form.name} ${form.colorway} with ${form.total} pieces? The number can never be raised.`)) return;
          setBusy(true);
          try {
            const r = await open({ data: { token, ...form, total: Number(form.total) } });
            refresh();
            onOpen(r.id);
          } catch (x: any) {
            setErr(x.message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <h3>Open an edition</h3>
        <p style={{ color: "var(--reg-muted)" }}>
          Mints every piece at once, numbered 001 to the total, each with its own QR code, barcode and private code. The
          total is locked forever.
        </p>
        <div className="field">
          <label htmlFor="ed-name">Piece name</label>
          <input id="ed-name" value={form.name} onChange={set("name")} required />
        </div>
        <div className="field">
          <label htmlFor="ed-col">Colourway (exactly as named on the product page)</label>
          <input id="ed-col" value={form.colorway} onChange={set("colorway")} required />
        </div>
        <div className="g3" style={{ gridTemplateColumns: "1fr 1fr 1fr" }}>
          <div className="field">
            <label htmlFor="ed-total">Pieces</label>
            <input id="ed-total" inputMode="numeric" value={form.total} onChange={set("total")} required />
          </div>
          <div className="field">
            <label htmlFor="ed-num">Product number</label>
            <input id="ed-num" value={form.productNumber} onChange={set("productNumber")} />
          </div>
          <div className="field">
            <label htmlFor="ed-cc">Colour code</label>
            <input id="ed-cc" placeholder="Auto" value={form.colourCode} onChange={set("colourCode")} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="ed-slug">Product slug (from the product page address)</label>
          <input id="ed-slug" value={form.productSlug} onChange={set("productSlug")} required />
        </div>
        <div className="field">
          <label htmlFor="ed-mat">Material</label>
          <input id="ed-mat" value={form.material} onChange={set("material")} />
          {err && <p className="err">{err}</p>}
        </div>
        <button className="btn" disabled={busy}>
          {busy ? "Minting…" : "Open edition and mint pieces"}
        </button>
      </form>
    </div>
  );
}

// --- Pieces -------------------------------------------------------------------

const MOVES: PieceStatus[] = ["in_atelier", "made", "verified", "dispatched", "owned", "out_of_circulation"];

function Pieces({
  token,
  editionFilter,
  setEditionFilter,
}: {
  token: string;
  editionFilter: string;
  setEditionFilter: (v: string) => void;
}) {
  const list = useServerFn(adminListRegistry);
  const eds = useServerFn(adminListEditions);
  const move = useServerFn(adminSetPieceStatus);
  const [rows, setRows] = useState<any[]>([]);
  const [editions, setEditions] = useState<any[]>([]);
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState<string | null>(null);
  const print = useServerFn(adminPrintCodes);
  const [codes, setCodes] = useState<Record<string, string> | null>(null);

  const refresh = useCallback(() => {
    list({ data: { token, editionId: editionFilter || undefined, status: status || undefined, q: q || undefined } })
      .then((r) => setRows(r))
      .catch((e) => setMsg(e.message));
  }, [token, editionFilter, status, q]);
  useEffect(refresh, [refresh]);
  useEffect(() => {
    eds({ data: { token } }).then(setEditions).catch(() => {});
  }, [token]);

  const chosen = useMemo(() => rows.filter((r) => sel.has(r.id)), [rows, sel]);
  const toggle = (id: string) =>
    setSel((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });

  useEffect(() => {
    if (!codes) return;
    const t = setTimeout(() => {
      window.print();
      setCodes(null);
    }, 600);
    return () => clearTimeout(t);
  }, [codes]);

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="g4" style={{ alignItems: "end" }}>
        <div className="field">
          <label htmlFor="f-ed">Edition</label>
          <select id="f-ed" value={editionFilter} onChange={(e) => setEditionFilter(e.target.value)}>
            <option value="">All editions</option>
            {editions.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name} · {e.colorway}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="f-st">Status</label>
          <select id="f-st" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Any status</option>
            {Object.entries(STATUS_LABEL).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="f-q">Serial, size or buyer email</label>
          <input id="f-q" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <button className="btn ghost" onClick={() => setSel(new Set(rows.map((r) => r.id)))}>
          Select all {rows.length}
        </button>
      </div>

      <div className="card" style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <strong className="num">{sel.size} selected</strong>
        <button className="btn ghost" disabled={!sel.size} onClick={() => print({ data: { token, pieceIds: [...sel] } }).then((r) => setCodes(r.codes)).catch((e) => setMsg(e.message))}>
          Print labels
        </button>
        {MOVES.map((m) => (
          <button
            key={m}
            className="btn ghost"
            disabled={!sel.size}
            onClick={async () => {
              if (m === "out_of_circulation" && !confirm("Retire these pieces for good? Their numbers are never reissued.")) return;
              try {
                const r = await move({ data: { token, pieceIds: [...sel], status: m } });
                setMsg(`${r.count} piece${r.count === 1 ? "" : "s"} moved to "${STATUS_LABEL[m]}".`);
                setSel(new Set());
                refresh();
              } catch (e: any) {
                setMsg(e.message);
              }
            }}
          >
            {STATUS_LABEL[m]}
          </button>
        ))}
        {msg && <span style={{ color: "var(--reg-muted)" }}>{msg}</span>}
      </div>

      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "1rem" }}>
          <thead>
            <tr style={{ textAlign: "left", borderBottom: "1px solid var(--color-border)" }}>
              <th style={{ padding: 10 }}>
                <span className="sr-only">Select</span>
              </th>
              <th style={{ padding: 10 }}>Serial</th>
              <th style={{ padding: 10 }}>Piece</th>
              <th style={{ padding: 10 }}>Status</th>
              <th style={{ padding: 10 }}>Owner</th>
              <th style={{ padding: 10 }}>Build</th>
              <th style={{ padding: 10 }}>Scans</th>
              <th style={{ padding: 10 }}>Record</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} style={{ borderBottom: "1px solid var(--color-border)" }}>
                <td style={{ padding: 10 }}>
                  <input
                    type="checkbox"
                    aria-label={`Select ${r.serial}`}
                    checked={sel.has(r.id)}
                    onChange={() => toggle(r.id)}
                    style={{ width: 20, height: 20 }}
                  />
                </td>
                <td style={{ padding: 10 }} className="mono">
                  {r.serial}
                </td>
                <td style={{ padding: 10 }}>
                  {r.piece_name} · {r.colorway} {r.size ? `· ${r.size}` : ""}
                </td>
                <td style={{ padding: 10 }}>{STATUS_LABEL[r.status as PieceStatus] ?? r.status}</td>
                <td style={{ padding: 10 }}>{r.buyer_email || (r.user_id ? "Account" : "–")}</td>
                <td style={{ padding: 10 }} className="num">
                  {r.build_count}
                </td>
                <td style={{ padding: 10 }} className="num">
                  {r.scan_count}
                </td>
                <td style={{ padding: 10 }}>
                  <a className="link" href={`/p/${r.public_token}`} target="_blank" rel="noreferrer">
                    Open
                  </a>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={8} style={{ padding: 16, color: "var(--reg-muted)" }}>
                  No pieces match. Open an edition to mint pieces.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {codes && <LabelSheet pieces={chosen.map((p) => ({ ...p, code: codes[p.id] }))} />}
    </div>
  );
}

/** Print sheet: one label per piece. QR opens its record; barcode carries the serial; the private code goes on the card inside the box. */
function LabelSheet({ pieces }: { pieces: any[] }) {
  return (
    <div className="print-only">
      <style>{`
        .print-only { position: fixed; left: -10000px; top: 0; }
        @media print {
          body * { visibility: hidden; }
          .print-only, .print-only * { visibility: visible; }
          .print-only { position: absolute; left: 0; top: 0; width: 100%; }
          .label-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6mm; padding: 6mm; }
          .label { border: 0.3mm solid #000; border-radius: 3mm; padding: 4mm; break-inside: avoid; font-family: Figtree, sans-serif; color: #000; }
          .label .qr { width: 26mm; height: 26mm; }
          .label .bc svg { width: 100%; height: 12mm; }
          .label .serial { font-family: 'JetBrains Mono', monospace; font-size: 8pt; }
          .label .num { font-family: Fraunces, serif; font-size: 18pt; }
          .label .code { font-family: 'JetBrains Mono', monospace; font-size: 7pt; margin-top: 2mm; border-top: 0.2mm dashed #000; padding-top: 1.5mm; }
        }
      `}</style>
      <div className="label-grid">
        {pieces.map((p) => (
          <div className="label" key={p.id}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: "3mm" }}>
              <div>
                <div style={{ fontFamily: "Fraunces, serif", letterSpacing: "0.2em" }}>KORE</div>
                <div className="num">
                  {p.edition_number}/{p.edition_total}
                </div>
                <div style={{ fontSize: "8pt" }}>
                  {p.piece_name} · {p.colorway}
                </div>
              </div>
              <div className="qr">
                <PieceQR token={p.public_token} dark="#000" light="#ffffff" />
              </div>
            </div>
            <div className="bc">
              <PieceBarcode serial={p.serial} height={40} />
            </div>
            <div className="serial">{p.serial}</div>
            <div className="code">Owner card · private code {p.code}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// --- Transfers and care ---------------------------------------------------------

const KIND: Record<string, string> = { sale: "Sale", gift: "Gift", inheritance: "Inheritance" };
const T_STATUS: Record<string, string> = { offered: "Waiting for the new owner", accepted: "Both agreed. Waiting for you", approved: "Approved", rejected: "Not approved", declined: "The new owner said no", cancelled: "Cancelled by the owner", expired: "Ran out after 14 days" };

function Requests({ token }: { token: string }) {
  const list = useServerFn(adminListRequests);
  const decide = useServerFn(adminDecideTransfer);
  const rebuild = useServerFn(adminUpdateRebuild);
  const quality = useServerFn(adminAnswerQuality);
  const [data, setData] = useState<Awaited<ReturnType<typeof adminListRequests>> | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const refresh = useCallback(() => {
    list({ data: { token } }).then(setData).catch((e) => setErr(e.message));
  }, [token]);
  useEffect(refresh, [refresh]);
  const then = (go: () => Promise<unknown>) => async () => { await go(); refresh(); };
  const step = (id: string, status: "received" | "rebuilding" | "returned" | "declined") => then(() => rebuild({ data: { token, id, status } }));

  if (err) return <p role="alert" className="card">{err}</p>;
  if (!data) return <p aria-busy="true">Loading…</p>;
  return (
    <div className="split">
      <div className="stack">
        <h2>Transfers</h2>
        {data.transfers.length === 0 && <p className="card">No transfers.</p>}
        {data.transfers.map((t) => (
          <div key={t.id} className="card" data-act={t.status === "accepted" || undefined}>
            <h3 className="mono">{t.member_pieces?.serial}</h3>
            <p>{KIND[t.kind]} to {t.to_email}{t.price_ngn ? `, for ₦${Number(t.price_ngn).toLocaleString("en-NG")}` : ""}. {t.note}</p>
            <p className="soft">{T_STATUS[t.status] ?? t.status}{t.decided_by && t.status !== "cancelled" ? `, by ${t.decided_by}` : ""}. Started {fmtDay(t.created_at)}{t.started_by !== "owner" ? " by the house" : ""}.</p>
            {(t.status === "accepted" || t.status === "offered") && (
              <div className="row-btns">
                {t.status === "accepted" && <Act label="Approve transfer" onSubmit={then(() => decide({ data: { token, id: t.id, approve: true } }))} />}
                <Act ghost label="Do not approve" onSubmit={then(() => decide({ data: { token, id: t.id, approve: false } }))} />
              </div>
            )}
          </div>
        ))}
        <h2>Lost and stolen</h2>
        {data.lost.length === 0 && <p className="card">No reports.</p>}
        {data.lost.map((l) => <div key={l.id} className="card"><h3 className="mono">{l.member_pieces?.serial}</h3><p>Reported {l.kind} on {fmtDay(l.created_at)}. {l.detail}</p><p className="soft">{l.status === "open" ? "Still missing" : "Closed"}</p></div>)}
      </div>
      <div className="stack">
        <h2>Problems reported</h2>
        {data.quality.length === 0 && <p className="card">No reports.</p>}
        {data.quality.map((r) => (
          <div key={r.id} className="card" data-act={r.status !== "answered" || undefined}>
            <h3 className="mono">{r.member_pieces?.serial}</h3><p>{r.description}</p><Photos links={r.links} />
            {r.answer && <p><b>KORE:</b> {r.answer}</p>}
            {r.status === "open" && <Act ghost label="Looking into it" onSubmit={then(() => quality({ data: { token, id: r.id, status: "looking" } }))} />}
            {r.status !== "answered" && <Act label="Send answer" onSubmit={then(() => quality({ data: { token, id: r.id, status: "answered", answer: answers[r.id] } }))}>
              <Field label="Answer the customer will read">{(id) => <textarea id={id} rows={2} required value={answers[r.id] ?? ""} onChange={(e) => setAnswers({ ...answers, [r.id]: e.target.value })} />}</Field></Act>}
          </div>
        ))}
        <h2>Rebuilds</h2>
        {data.rebuilds.length === 0 && <p className="card">No rebuild requests.</p>}
        {data.rebuilds.map((r) => (
          <div key={r.id} className="card" data-act={r.status === "requested" || undefined}>
            <h3 className="mono">{r.member_pieces?.serial}, build {r.member_pieces?.build_count}</h3>
            <p>{r.description}</p><Photos links={r.links} />
            <p className="soft">{r.status}</p>
            {["requested", "received", "rebuilding"].includes(r.status) && (
              <div className="row-btns">
                {r.status === "requested" && <Act ghost label="Piece received" onSubmit={step(r.id, "received")} />}
                {r.status !== "rebuilding" && <Act ghost label="Start rebuild" onSubmit={step(r.id, "rebuilding")} />}
                {r.status === "rebuilding" && <Act label="Rebuilt and returned" onSubmit={step(r.id, "returned")} />}
                <Act ghost label="Decline" onSubmit={step(r.id, "declined")} />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

const Photos = ({ links }: { links: string[] }) => links.length ? <div className="photos">{links.map((l) => <a key={l} href={l} target="_blank" rel="noreferrer"><img src={l} alt="Sent by the customer" /></a>)}</div> : null;
