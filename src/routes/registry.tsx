import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { HouseShell, useInView } from "@/components/chrome/house-shell";

export const Route = createFileRoute("/registry")({
  component: RegistryPage,
  head: () => ({
    meta: [
      { title: "The KORE registry — every piece, numbered for life" },
      {
        name: "description",
        content:
          "How KORE numbers, registers, tracks, transfers and rebuilds every piece it makes. Verify any KORE piece by its serial or its QR code.",
      },
      { name: "page-type", content: "product" },
      { name: "site-kind", content: "other" },
    ],
  }),
});

const LIFE = [
  { t: "Paid", d: "Paystack confirms the payment. The registry reserves the lowest free number in your colourway." },
  { t: "In your space", d: "The piece appears in your space at once, with its QR code, barcode and private code." },
  { t: "At the atelier", d: "A tailor cuts and sews it by hand. You see each step as it happens." },
  { t: "Checked and sealed", d: "It is checked against the KORE standard, then sealed and boxed." },
  { t: "Delivered", d: "It reaches you. The passport now shows it held by its owner." },
  { t: "Kept for life", d: "Rebuilt if it is damaged, passed on when you choose. Same number throughout." },
];

const TRANSFER = [
  { t: "The owner asks", d: "From their space, the owner names the new owner's email and, if it is a sale, the agreed price." },
  { t: "KORE checks", d: "The house confirms the piece and the people. Nothing moves without KORE's approval." },
  { t: "The registry moves it", d: "The piece moves to the new owner's space with a new private code. The old code stops working." },
  { t: "The line is kept", d: "The passport adds the new owner by initials. The number and the build count stay with the piece." },
];

function RegistryPage() {
  const navigate = useNavigate();
  const [ref, setRef] = useState("");
  const [err, setErr] = useState<string | null>(null);
  useInView(".develop", { threshold: 0.35, once: true });

  return (
    <HouseShell>
      <section className="hero">
        <div className="wrap split" style={{ flex: 1 }}>
          <div data-enter>
            <p className="kicker">The KORE registry</p>
            <h1 style={{ marginTop: 10 }}>Every KORE piece, numbered and registered for life.</h1>
            <p className="lede" style={{ marginTop: 18 }}>
              Each piece carries a QR code and a barcode tied to one record. Scan it to see what it is, which number it
              carries, how many exist and who has held it.
            </p>
            <form
              id="verify"
              style={{ marginTop: 28, display: "grid", gap: 10, maxWidth: 560, scrollMarginTop: 96 }}
              onSubmit={(e) => {
                e.preventDefault();
                const v = ref.trim();
                if (v.length < 6) {
                  setErr("Enter the serial printed under the barcode, for example KORE-001-BLU-043.");
                  return;
                }
                navigate({ to: "/p/$token", params: { token: v } });
              }}
            >
              <div className="field">
                <label htmlFor="verify-ref">Verify a piece by its serial</label>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <input
                    id="verify-ref"
                    value={ref}
                    onChange={(e) => setRef(e.target.value)}
                    placeholder="KORE-001-BLU-043"
                    autoComplete="off"
                    style={{ flex: "1 1 220px" }}
                  />
                  <button className="btn">Check the registry</button>
                </div>
                {err && <p className="err">{err}</p>}
              </div>
            </form>
          </div>
          <div className="frame" style={{ aspectRatio: "4 / 5", maxHeight: "calc(100svh - 160px)" }}>
            <img src="/house/hem-tag.jpg" alt="The KORE tag sewn into a FORMME I hem" />
          </div>
        </div>
      </section>

      <section id="life">
        <div className="wrap">
          <h2 style={{ maxWidth: 940 }}>
            From payment to your space. <span className="soft">Nothing to claim, nothing to type.</span>
          </h2>
          <p className="lede" style={{ marginTop: 14 }}>
            The email you pay with is the key. Sign in with it and your pieces are already there, even if you checked out
            as a guest.
          </p>
          <ol className="g3" style={{ marginTop: 32, listStyle: "none", padding: 0 }}>
            {LIFE.map((s, i) => (
              <li key={s.t} className="card lift">
                <span className="num" style={{ fontFamily: "Fraunces, serif", color: "var(--h-accent)", fontSize: "1.2rem" }}>
                  0{i + 1}
                </span>
                <h3 style={{ marginTop: 6 }}>{s.t}</h3>
                <p style={{ marginTop: 8, color: "var(--h-muted)" }}>{s.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="inv" id="transfer">
        <div className="wrap split">
          <div>
            <h2>
              Passing a piece on. <span className="soft">The house approves every change of hands.</span>
            </h2>
            <p className="lede" style={{ marginTop: 18 }}>
              KORE pieces are kept, given and resold. As an edition shrinks, each piece in it becomes rarer, so the record
              of who has held it matters.
            </p>
            <Link to="/dashboard" search={{ panel: "pieces" } as any} className="btn" style={{ marginTop: 28 }}>
              Open my pieces
            </Link>
          </div>
          <ol style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 12 }}>
            {TRANSFER.map((s, i) => (
              <li key={s.t} className="card">
                <h3>
                  <span className="num" style={{ color: "#9db2f0" }}>
                    {i + 1}.
                  </span>{" "}
                  {s.t}
                </h3>
                <p style={{ marginTop: 6, color: "var(--h-inv-muted)" }}>{s.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="band" id="rebuild">
        <div className="wrap split">
          <div className="frame develop" style={{ aspectRatio: "4 / 5", maxHeight: "calc(100svh - 160px)" }}>
            <img src="/house/hem.jpg" alt="A FORMME I trouser hem, finished by hand" loading="lazy" />
          </div>
          <div>
            <p className="kicker">Rebuilds</p>
            <h2 style={{ marginTop: 10 }}>
              Damaged pieces come home. <span className="soft">They leave new, under the same number.</span>
            </h2>
            <p className="lede" style={{ marginTop: 18 }}>
              Nothing is replaced and no extra piece is ever made. The atelier rebuilds the piece from new and the registry
              raises its build count, so the passport shows it was rebuilt and when.
            </p>
            <ul style={{ listStyle: "none", padding: 0, margin: "24px 0 0", display: "grid", gap: 10 }}>
              <li>Request a rebuild from your space, in a sentence or two.</li>
              <li>KORE collects the piece and the atelier remakes it.</li>
              <li>It comes back to you with the same number, build 2.</li>
            </ul>
          </div>
        </div>
      </section>

      <section id="owners">
        <div className="wrap split">
          <div>
            <h2>
              Already own KORE? <span className="soft">Your pieces are waiting in your space.</span>
            </h2>
            <p className="lede" style={{ marginTop: 18 }}>
              Sign in with the email you paid with. If your piece came with a private code on its owner card, you can add it
              by hand too.
            </p>
            <div style={{ display: "flex", gap: 12, marginTop: 28, flexWrap: "wrap" }}>
              <Link to="/dashboard" search={{ panel: "pieces" } as any} className="btn">
                Open my space
              </Link>
              <Link to="/dashboard" search={{ panel: "piece" } as any} className="btn ghost">
                Add a piece with its code
              </Link>
            </div>
          </div>
          <div className="frame zoom" style={{ aspectRatio: "4 / 3" }}>
            <img src="/house/idcard.jpg" alt="The KORE owner card" loading="lazy" />
          </div>
        </div>
      </section>
    </HouseShell>
  );
}
