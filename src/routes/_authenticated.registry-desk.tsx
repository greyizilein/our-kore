import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useMemo, useState } from "react";
import { SiteHeader } from "@/components/chrome/site-header";
import { PieceBarcode, PieceQR } from "@/components/registry/codes";
import { useAuth } from "@/lib/auth/auth-context";
import { adminWhoAmI } from "@/lib/admin.functions";
import { FORMME_I_PRODUCT } from "@/lib/products";
import {
  adminDecideTransfer,
  adminListEditions,
  adminListRegistry,
  adminListRequests,
  adminOpenEdition,
  adminSetPieceStatus,
  adminUpdateRebuild,
  STATUS_LABEL,
  type PieceStatus,
} from "@/lib/registry.functions";

export const Route = createFileRoute("/_authenticated/registry-desk")({
  component: RegistryDesk,
  head: () => ({ meta: [{ title: "Registry desk — KORE" }, { name: "robots", content: "noindex" }] }),
});

type Tab = "editions" | "pieces" | "requests";

function RegistryDesk() {
  const { session } = useAuth();
  const token = session?.access_token ?? "";
  const who = useServerFn(adminWhoAmI);
  const [admin, setAdmin] = useState<boolean | null>(null);
  const [tab, setTab] = useState<Tab>("pieces");
  const [editionFilter, setEditionFilter] = useState<string>("");

  useEffect(() => {
    if (!token) return;
    who({ data: { token } })
      .then((r) => setAdmin(r.admin))
      .catch(() => setAdmin(false));
  }, [token]);

  return (
    <div className="house" style={{ minHeight: "100svh" }}>
      <SiteHeader />
      <div className="wrap no-print" style={{ paddingTop: 96, paddingBottom: 64 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "end", gap: 16, flexWrap: "wrap" }}>
          <div>
            <p className="kicker">KORE house</p>
            <h1 style={{ fontSize: "clamp(2.2rem,4vw,3.4rem)", marginTop: 6 }}>Registry desk</h1>
            <p className="lede" style={{ marginTop: 8 }}>
              Open editions, print the codes, move pieces through the atelier, approve transfers and rebuilds.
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
              {(["pieces", "editions", "requests"] as Tab[]).map((t) => (
                <button
                  key={t}
                  role="tab"
                  aria-selected={tab === t}
                  className={tab === t ? "btn" : "btn ghost"}
                  onClick={() => setTab(t)}
                >
                  {t === "pieces" ? "Pieces" : t === "editions" ? "Editions" : "Transfers and rebuilds"}
                </button>
              ))}
            </div>
            <div style={{ marginTop: 28 }}>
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
    productSlug: FORMME_I_PRODUCT.slug,
    productNumber: FORMME_I_PRODUCT.number,
    name: "FORMME I",
    collection: "FORMME",
    colorway: FORMME_I_PRODUCT.colorways[0].name,
    total: "150",
    material: FORMME_I_PRODUCT.fabric,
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
            <p style={{ color: "var(--h-muted)", marginTop: 6 }} className="num">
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
        <p style={{ color: "var(--h-muted)" }}>
          Mints every piece at once, numbered 001 to the total, each with its own QR code, barcode and private code. The
          total is locked forever.
        </p>
        <div className="field">
          <label htmlFor="ed-name">Piece name</label>
          <input id="ed-name" value={form.name} onChange={set("name")} required />
        </div>
        <div className="field">
          <label htmlFor="ed-col">Colourway</label>
          <select id="ed-col" value={form.colorway} onChange={set("colorway")}>
            {FORMME_I_PRODUCT.colorways.map((c) => (
              <option key={c.name}>{c.name}</option>
            ))}
          </select>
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
          <label htmlFor="ed-slug">Product page</label>
          <input id="ed-slug" value={form.productSlug} onChange={set("productSlug")} />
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
  const [printing, setPrinting] = useState(false);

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
    if (!printing) return;
    const t = setTimeout(() => {
      window.print();
      setPrinting(false);
    }, 600);
    return () => clearTimeout(t);
  }, [printing]);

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
          <label htmlFor="f-q">Serial, code or buyer email</label>
          <input id="f-q" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <button className="btn ghost" onClick={() => setSel(new Set(rows.map((r) => r.id)))}>
          Select all {rows.length}
        </button>
      </div>

      <div className="card" style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <strong className="num">{sel.size} selected</strong>
        <button className="btn ghost" disabled={!sel.size} onClick={() => setPrinting(true)}>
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
        {msg && <span style={{ color: "var(--h-muted)" }}>{msg}</span>}
      </div>

      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "1rem" }}>
          <thead>
            <tr style={{ textAlign: "left", borderBottom: "1px solid var(--h-line)" }}>
              <th style={{ padding: 10 }}>
                <span className="sr-only">Select</span>
              </th>
              <th style={{ padding: 10 }}>Serial</th>
              <th style={{ padding: 10 }}>Piece</th>
              <th style={{ padding: 10 }}>Status</th>
              <th style={{ padding: 10 }}>Owner</th>
              <th style={{ padding: 10 }}>Build</th>
              <th style={{ padding: 10 }}>Scans</th>
              <th style={{ padding: 10 }}>Passport</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} style={{ borderBottom: "1px solid var(--h-line)" }}>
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
                <td colSpan={8} style={{ padding: 16, color: "var(--h-muted)" }}>
                  No pieces match. Open an edition to mint pieces.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {printing && <LabelSheet pieces={chosen} />}
    </div>
  );
}

/** Print sheet: one label per piece. QR opens the passport; barcode carries the serial; the private code goes on the card inside the box. */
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
          .label { border: 0.3mm solid #0c2340; border-radius: 3mm; padding: 4mm; break-inside: avoid; font-family: Figtree, sans-serif; color: #0c2340; }
          .label .qr { width: 26mm; height: 26mm; }
          .label .bc svg { width: 100%; height: 12mm; }
          .label .serial { font-family: 'JetBrains Mono', monospace; font-size: 8pt; }
          .label .num { font-family: Fraunces, serif; font-size: 18pt; }
          .label .code { font-family: 'JetBrains Mono', monospace; font-size: 7pt; margin-top: 2mm; border-top: 0.2mm dashed #0c2340; padding-top: 1.5mm; }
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
                <PieceQR token={p.public_token} dark="#0c2340" light="#ffffff" />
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

// --- Requests -------------------------------------------------------------------

function Requests({ token }: { token: string }) {
  const list = useServerFn(adminListRequests);
  const decide = useServerFn(adminDecideTransfer);
  const rebuild = useServerFn(adminUpdateRebuild);
  const [data, setData] = useState<{ transfers: any[]; rebuilds: any[] } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const refresh = useCallback(() => {
    list({ data: { token } }).then(setData).catch((e) => setMsg(e.message));
  }, [token]);
  useEffect(refresh, [refresh]);
  const act = async (fn: () => Promise<unknown>, done: string) => {
    try {
      await fn();
      setMsg(done);
      refresh();
    } catch (e: any) {
      setMsg(e.message);
    }
  };

  return (
    <div className="split" style={{ alignItems: "start" }}>
      <div style={{ display: "grid", gap: 12 }}>
        <h2 style={{ fontSize: "1.8rem" }}>Transfers</h2>
        {msg && <p style={{ color: "var(--h-muted)" }}>{msg}</p>}
        {data?.transfers.length === 0 && <p className="card">No transfer requests.</p>}
        {data?.transfers.map((t) => (
          <div key={t.id} className="card" style={{ display: "grid", gap: 8 }}>
            <strong className="mono">{t.member_pieces?.serial}</strong>
            <p>
              To {t.to_email}
              {t.price_ngn ? `, for ₦${Number(t.price_ngn).toLocaleString("en-NG")}` : ""}. {t.note}
            </p>
            <p style={{ color: "var(--h-muted)" }}>
              {t.status === "pending" ? "Waiting for KORE" : `${t.status} by ${t.decided_by ?? "owner"}`}
            </p>
            {t.status === "pending" && (
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <button className="btn" onClick={() => act(() => decide({ data: { token, id: t.id, approve: true } }), "Transfer approved. The piece has moved.")}>
                  Approve transfer
                </button>
                <button className="btn ghost" onClick={() => act(() => decide({ data: { token, id: t.id, approve: false } }), "Transfer declined.")}>
                  Decline
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
      <div style={{ display: "grid", gap: 12 }}>
        <h2 style={{ fontSize: "1.8rem" }}>Rebuilds</h2>
        {data?.rebuilds.length === 0 && <p className="card">No rebuild requests.</p>}
        {data?.rebuilds.map((r) => (
          <div key={r.id} className="card" style={{ display: "grid", gap: 8 }}>
            <strong className="mono">
              {r.member_pieces?.serial} · build {r.member_pieces?.build_count}
            </strong>
            <p>{r.description}</p>
            <p style={{ color: "var(--h-muted)" }}>Status: {r.status}</p>
            {["requested", "received", "rebuilding"].includes(r.status) && (
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                {r.status === "requested" && (
                  <button className="btn ghost" onClick={() => act(() => rebuild({ data: { token, id: r.id, status: "received" } }), "Marked received.")}>
                    Piece received
                  </button>
                )}
                {r.status !== "rebuilding" && (
                  <button className="btn ghost" onClick={() => act(() => rebuild({ data: { token, id: r.id, status: "rebuilding" } }), "Rebuild started.")}>
                    Start rebuild
                  </button>
                )}
                <button className="btn" onClick={() => act(() => rebuild({ data: { token, id: r.id, status: "returned" } }), "Returned to its owner. Build count raised.")}>
                  Rebuilt and returned
                </button>
                <button className="btn ghost" onClick={() => act(() => rebuild({ data: { token, id: r.id, status: "declined" } }), "Request declined.")}>
                  Decline
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
