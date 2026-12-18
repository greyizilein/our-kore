import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { HouseShell } from "@/components/chrome/house-shell";
import { PieceBarcode, PieceQR } from "@/components/registry/codes";
import { useAuth } from "@/lib/auth/auth-context";
import { getPassport, LIFE_STEPS, STATUS_LABEL, type PieceStatus } from "@/lib/registry.functions";

export const Route = createFileRoute("/p/$token")({
  component: Passport,
  head: () => ({
    meta: [
      { title: "KORE piece passport" },
      { name: "description", content: "The registry record of one numbered KORE piece: its number, its edition, its life and its owner." },
      { name: "robots", content: "noindex" },
    ],
  }),
});

type Data = Awaited<ReturnType<typeof getPassport>>;

const VIA: Record<string, string> = {
  purchase: "Bought from KORE",
  transfer: "Passed on, approved by KORE",
  claim: "Claimed with its code",
  gift: "Given",
  legacy: "Registered",
};

function fmt(d: string) {
  return new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

function Passport() {
  const { token } = Route.useParams();
  const { session, loading } = useAuth();
  const fetchPassport = useServerFn(getPassport);
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (loading) return;
    let live = true;
    fetchPassport({ data: { ref: token, authToken: session?.access_token ?? null } })
      .then((d) => live && setData(d))
      .catch(() => live && setError("The registry could not be reached. Try again in a moment."));
    return () => {
      live = false;
    };
  }, [token, loading, session?.access_token]);

  if (error || (data && !data.found)) {
    return (
      <HouseShell>
        <section>
          <div className="wrap" style={{ maxWidth: 760 }}>
            <h1 style={{ fontSize: "clamp(2.4rem,5vw,4rem)" }}>
              {error ? "The registry is out of reach right now." : "This code is not in the KORE registry."}
            </h1>
            <p className="lede" style={{ marginTop: 18 }}>
              {error ??
                "Every genuine KORE piece opens a record here. If you scanned a label and landed on this page, the piece may not be ours. Tell us where you found it and we will look into it."}
            </p>
            <div style={{ display: "flex", gap: 12, marginTop: 28, flexWrap: "wrap" }}>
              <Link to="/registry" hash="verify" className="btn">
                Check another code
              </Link>
              <Link to="/contact" className="btn ghost">
                Report a piece
              </Link>
            </div>
          </div>
        </section>
      </HouseShell>
    );
  }

  if (!data) {
    return (
      <HouseShell>
        <section aria-busy="true">
          <div className="wrap">
            <h1 style={{ fontSize: "clamp(2rem,4vw,3rem)" }}>Opening the registry record…</h1>
          </div>
        </section>
      </HouseShell>
    );
  }

  const { piece, edition, events, lineage, isOwner } = data;
  const status = piece.status as PieceStatus;
  const stepIx = LIFE_STEPS.indexOf(status);
  const inCirculation = edition ? edition.total - edition.retired : piece.total;

  return (
    <HouseShell>
      <section className="hero" data-enter>
        <div className="wrap enter">
          <p className="kicker">{status === "out_of_circulation" ? "Retired piece" : "Genuine KORE piece"}</p>
          <div className="split wide-left" style={{ marginTop: 14, alignItems: "start" }}>
            <div>
              <h1>
                {piece.name || "KORE piece"} <span className="soft">{piece.colorway}</span>
              </h1>
              <p className="lede" style={{ marginTop: 18 }}>
                Number {piece.number} of {piece.total}. {STATUS_LABEL[status]}.
                {piece.buildCount > 1 ? ` Rebuilt ${piece.buildCount - 1} time${piece.buildCount > 2 ? "s" : ""}, same number.` : ""}
              </p>
              <dl className="g3" style={{ marginTop: 28 }}>
                <div className="card">
                  <dt className="kicker">Edition</dt>
                  <dd className="num" style={{ fontSize: "1.6rem", marginTop: 6 }}>
                    {piece.total} pieces, never more
                  </dd>
                </div>
                <div className="card">
                  <dt className="kicker">In circulation</dt>
                  <dd className="num" style={{ fontSize: "1.6rem", marginTop: 6 }}>
                    {inCirculation ?? "–"}
                  </dd>
                </div>
                <div className="card">
                  <dt className="kicker">Build</dt>
                  <dd className="num" style={{ fontSize: "1.6rem", marginTop: 6 }}>
                    {piece.buildCount}
                  </dd>
                </div>
              </dl>
              {isOwner ? (
                <div className="card" style={{ marginTop: 16 }}>
                  <p>
                    <strong>This piece is yours.</strong> Its full record, its private code and the transfer and rebuild
                    requests live in your space.
                  </p>
                  <Link to="/dashboard" search={{ panel: "pieces" } as any} className="btn" style={{ marginTop: 14 }}>
                    Open my space
                  </Link>
                </div>
              ) : (
                <p style={{ marginTop: 18, color: "var(--h-muted)" }}>
                  {data.currentOwner
                    ? `Held by ${data.currentOwner}. Owners are never named in public.`
                    : "Not yet with an owner."}
                </p>
              )}
            </div>
            <div className="passport" aria-label="Piece passport">
              <div className="row">
                <span className="label">KORE registry</span>
                <span className="mono">{piece.serial}</span>
              </div>
              <div className="row" style={{ alignItems: "end" }}>
                <div>
                  <div className="label">Number</div>
                  <div className="big num">
                    {piece.number}
                    <span style={{ fontSize: "0.45em", color: "#a3adb9" }}> / {piece.total}</span>
                  </div>
                </div>
                <div className="qr">
                  <PieceQR token={piece.token} />
                </div>
              </div>
              {edition && (
                <div>
                  <div className="row label">
                    <span>Owned</span>
                    <span className="num">
                      {edition.owned} of {edition.total}
                    </span>
                  </div>
                  <div className="meter" style={{ marginTop: 8 }}>
                    <i style={{ width: `${Math.round((edition.owned / Math.max(1, edition.total)) * 100)}%` }} />
                  </div>
                </div>
              )}
              <div className="bar">
                <PieceBarcode serial={piece.serial} />
              </div>
              <div className="row label">
                <span>{piece.material || "Cotton–lyocell twill"}</span>
                <span>{piece.workshop || "Made to order, Abuja"}</span>
              </div>
              {isOwner && piece.claimCode && (
                <div className="row label">
                  <span>Private code</span>
                  <span className="mono" style={{ color: "#f3f1ec" }}>
                    {piece.claimCode}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="surface">
        <div className="wrap split" style={{ alignItems: "start" }}>
          <div>
            <h2>
              Its life so far. <span className="soft">Every step, logged.</span>
            </h2>
            {stepIx >= 0 && (
              <ol className="g3" style={{ marginTop: 28, gridTemplateColumns: "repeat(3,1fr)", listStyle: "none", padding: 0 }}>
                {LIFE_STEPS.map((s, i) => (
                  <li
                    key={s}
                    className="card"
                    style={{
                      background: i <= stepIx ? "var(--h-ink)" : "var(--h-bg)",
                      color: i <= stepIx ? "var(--h-inv-ink)" : "var(--h-muted)",
                      padding: 16,
                    }}
                  >
                    {STATUS_LABEL[s]}
                  </li>
                ))}
              </ol>
            )}
          </div>
          <ul className="life" aria-label="Registry events">
            {events.length === 0 && <li>Registered with KORE.</li>}
            {events.map((e, i) => (
              <li key={i}>
                <div>
                  <p>{e.note}</p>
                  <time dateTime={e.created_at}>{fmt(e.created_at)}</time>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="inv">
        <div className="wrap split">
          <div>
            <h2>
              One owner at a time. <span className="soft">Passed on, never copied.</span>
            </h2>
            <p className="lede" style={{ marginTop: 18 }}>
              A KORE piece can change hands. The owner asks, KORE approves, and the registry moves the piece to its new
              owner with a new private code. The number stays with the piece for life.
            </p>
            <div style={{ display: "flex", gap: 12, marginTop: 28, flexWrap: "wrap" }}>
              <Link to="/registry" className="btn">
                How the registry works
              </Link>
              <Link to="/contact" className="btn ghost">
                Report this piece
              </Link>
            </div>
          </div>
          <ol style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 12 }}>
            {lineage.length === 0 && (
              <li className="card">
                <p>No owner yet. This number is waiting for its first.</p>
              </li>
            )}
            {lineage.map((o) => (
              <li key={o.n} className="card" style={{ display: "flex", justifyContent: "space-between", gap: 16 }}>
                <span>
                  <strong>Owner {o.n}</strong> · {o.who}
                  <br />
                  <span style={{ color: "var(--h-inv-muted)" }}>{VIA[o.via] ?? o.via}</span>
                </span>
                <span className="num" style={{ color: "var(--h-inv-muted)", textAlign: "right" }}>
                  {fmt(o.since)}
                  {o.until ? ` – ${fmt(o.until)}` : " – today"}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </HouseShell>
  );
}
