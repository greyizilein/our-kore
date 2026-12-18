import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { HouseShell, useInView } from "@/components/chrome/house-shell";
import { LazyVideo } from "@/components/chrome/lazy-video";
import { PieceBarcode, PieceQR } from "@/components/registry/codes";
import { usePageText } from "@/lib/cms/page-content";
import { FORMME_I_PRODUCT } from "@/lib/products";

/*
  KORE home. Kind: product house (site-kind other). Deal: film hero; KORE's own
  colours (paper #f3f1ec, navy #0c2340, KORE Blue #173fae) because the brand
  already owns them; Fraunces + Figtree; nav split, footer columns, close type,
  one brand band, pill buttons, wordmark. Moments: pinned chapters (how a piece
  comes to exist) and picture develops (permanence).
*/

const TIERS = [
  { slug: "access", name: "Access", price: "€50", perks: ["Full collection access", "Member pricing", "KORE concierge", "Book 1 piece before release"] },
  { slug: "reserve", name: "Reserve", price: "€75", perks: ["Everything in Access", "Book 2 pieces before release", "Priority shipping", "Extended holds"] },
  { slug: "atelier", name: "Atelier", price: "€120", perks: ["Everything in Reserve", "3 pieces in 2 colours", "Unlimited atelier visits", "A dedicated liaison"] },
] as const;

const FILMS = [
  { src: "/v-theme/reel1.mp4", poster: "/posters/reel1.jpg", name: "Field overcoat" },
  { src: "/v-theme/reel2.mp4", poster: "/posters/reel2.jpg", name: "Atelier trouser" },
  { src: "/media/tailor.mp4", poster: "/posters/tailor.jpg", name: "At the bench" },
] as const;

export const Route = createFileRoute("/")({
  component: Home,
  head: () => ({
    meta: [
      { title: "KORE — Intelligent casualwear, made to order in Abuja" },
      {
        name: "description",
        content:
          "KORE is a Nigerian casualwear house. Every piece is made to order, numbered, registered for life and rebuilt rather than replaced. FORMME I full set, ₦350,000.",
      },
      { name: "page-type", content: "product" },
      { name: "site-kind", content: "other" },
      { property: "og:title", content: "KORE — Intelligent casualwear" },
      { property: "og:description", content: "Made to order in Abuja. Every piece numbered and registered for life." },
      { property: "og:image", content: "/posters/hero.jpg" },
    ],
  }),
});

function Home() {
  useInView(".chapters .steps > article", { threshold: 0.55 });
  useInView(".develop", { threshold: 0.35, once: true });

  return (
    <HouseShell>
      <Hero />
      <Release />
      <House />
      <Registry />
      <Permanence />
      <Films />
      <Membership />
      <Company />
    </HouseShell>
  );
}

// 1 ------------------------------------------------------------------------------
function Hero() {
  const kicker = usePageText("home", "hero.eyebrow", "FORMME I, now taking orders");
  const title = usePageText("home", "hero.house.title", "Intelligent casualwear, made to order in Abuja.");
  const fact = usePageText(
    "home",
    "hero.house.fact",
    "The FORMME I full set is ₦350,000. Every piece is numbered, registered and rebuilt for life.",
  );
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(true);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      video.current?.pause();
      setPlaying(false);
    }
  }, []);

  return (
    <section className="hero" aria-label="KORE">
      <div className="wrap" style={{ display: "flex", flex: 1 }}>
        <div className="film" style={{ width: "100%" }}>
          <video
            ref={video}
            src="/v-theme/hero.mp4"
            poster="/posters/hero.jpg"
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            aria-hidden="true"
          />
          <div className="box" data-enter>
            <p className="kicker" style={{ color: "#9db2f0" }}>
              {kicker}
            </p>
            <h1 style={{ marginTop: 10 }}>{title}</h1>
            <p className="fact">{fact}</p>
            <div className="acts">
              <Link to="/product/$slug" params={{ slug: "formme-i-full-set" }} className="btn" style={{ background: "#f3f1ec", color: "#0c2340", borderColor: "#f3f1ec" }}>
                Order FORMME I
              </Link>
              <Link to="/registry" hash="verify" className="btn ghost" style={{ color: "#f3f1ec" }}>
                Verify a piece
              </Link>
            </div>
          </div>
          <button
            type="button"
            className="play"
            aria-pressed={!playing}
            onClick={() => {
              const v = video.current;
              if (!v) return;
              if (v.paused) {
                v.play();
                setPlaying(true);
              } else {
                v.pause();
                setPlaying(false);
              }
            }}
          >
            {playing ? "Pause film" : "Play film"}
          </button>
        </div>
      </div>
    </section>
  );
}

// 2 ------------------------------------------------------------------------------
function Release() {
  const story = usePageText(
    "home",
    "release.body",
    "A generously cut outer shirt that sits away from the body like a light jacket, an inner layer, and a relaxed trouser that finishes cleanly at the ankle. Breathable cotton–lyocell twill.",
  );
  const [colour, setColour] = useState(0);
  const pics = ["/house/model-blue.jpg", "/house/forme1.jpg"];
  return (
    <section id="formme-i">
      <div className="wrap split">
        <div>
          <p className="kicker">The current release</p>
          <h2 style={{ marginTop: 10 }}>
            FORMME I. <span className="soft">Three pieces that work as one.</span>
          </h2>
          <p className="lede" style={{ marginTop: 18 }}>
            {story}
          </p>
          <div style={{ marginTop: 26 }}>
            <p style={{ fontWeight: 600 }}>Colourway: {FORMME_I_PRODUCT.colorways[colour].name}</p>
            <div role="radiogroup" aria-label="Colourway" style={{ display: "flex", gap: 10, marginTop: 10, flexWrap: "wrap" }}>
              {FORMME_I_PRODUCT.colorways.map((c, i) => (
                <button
                  key={c.name}
                  type="button"
                  role="radio"
                  aria-checked={colour === i}
                  aria-label={c.name}
                  onClick={() => setColour(i)}
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 999,
                    background: c.hex,
                    border: colour === i ? "3px solid #0c2340" : "1px solid #d9d4c8",
                    boxShadow: colour === i ? "inset 0 0 0 3px #f3f1ec" : "none",
                    transition: "transform 160ms",
                  }}
                />
              ))}
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 18, marginTop: 28, flexWrap: "wrap" }}>
            <Link to="/product/$slug" params={{ slug: "formme-i-full-set" }} className="btn">
              Order the full set
            </Link>
            <span className="num" style={{ fontFamily: "Fraunces, serif", fontSize: "1.9rem" }}>
              ₦350,000
            </span>
          </div>
        </div>
        <Link
          to="/product/$slug"
          params={{ slug: "formme-i-full-set" }}
          aria-label="FORMME I full set"
          style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}
        >
          {pics.map((src, i) => (
            <div key={src} className="frame" style={{ aspectRatio: "3 / 4.4", marginTop: i === 1 ? 0 : 0 }}>
              <img src={src} alt={i === 0 ? "FORMME I worn in KORE Blue" : "FORMME I outer shirt and trouser"} loading="lazy" />
            </div>
          ))}
        </Link>
      </div>
    </section>
  );
}

// 3 ------------------------------------------------------------------------------
const CHAPTERS = [
  {
    img: "/house/sketch.jpg",
    alt: "KORE design drawings for FORMME I",
    title: "Designed in the house",
    body: "Every piece starts as a drawing in Abuja and a fit tried on real bodies. Nothing is designed for a season, so nothing goes out of date.",
  },
  {
    img: "/house/cuff.jpg",
    alt: "A FORMME I cuff, sewn by hand",
    title: "Made by hand, to order",
    body: "Your order goes to the atelier. A tailor cuts and sews your piece, signs it off, and it is checked against the KORE standard before it is sealed.",
  },
  {
    img: "/house/tags.jpg",
    alt: "KORE labels carrying the piece code",
    title: "Numbered and registered",
    body: "Each piece carries a QR code and a barcode tied to one record in the KORE registry: its number, its edition, its maker and its owner.",
  },
  {
    img: "/house/model-close.jpg",
    alt: "FORMME I worn, close up",
    title: "Delivered, then kept",
    body: "It arrives boxed like good hardware. The moment you pay, it appears in your space with its codes, and it stays registered to you for life.",
  },
];

function House() {
  return (
    <section data-h="2" id="system" style={{ justifyContent: "flex-start" }}>
      <div className="wrap">
        <h2 style={{ maxWidth: 900 }}>
          How a KORE piece comes to exist. <span className="soft">Four steps, one record.</span>
        </h2>
        <div className="chapters" style={{ marginTop: 32 }}>
          <div className="steps">
            {CHAPTERS.map((c, i) => (
              <article key={c.title} data-i={i} style={{ minHeight: "calc((100svh - var(--h-nav)) / 2)" }}>
                <div className="frame mobile-pic">
                  <img src={c.img} alt={c.alt} loading="lazy" />
                </div>
                <span className="n">0{i + 1}</span>
                <h3>{c.title}</h3>
                <p className="lede">{c.body}</p>
              </article>
            ))}
          </div>
          <div className="pin" aria-hidden="true">
            <ChapterPictures />
          </div>
        </div>
      </div>
    </section>
  );
}

function ChapterPictures() {
  const [on, setOn] = useState(0);
  useEffect(() => {
    const arts = Array.from(document.querySelectorAll<HTMLElement>(".chapters .steps > article"));
    const mo = new MutationObserver(() => {
      const lit = arts.filter((a) => a.dataset.on === "1").map((a) => Number(a.dataset.i));
      if (lit.length) setOn(lit[lit.length - 1]);
    });
    arts.forEach((a) => mo.observe(a, { attributes: true, attributeFilter: ["data-on"] }));
    return () => mo.disconnect();
  }, []);
  return (
    <div className="frame">
      {CHAPTERS.map((c, i) => (
        <img key={c.img} src={c.img} alt="" data-on={on === i ? "1" : "0"} loading="lazy" />
      ))}
    </div>
  );
}

// 4 ------------------------------------------------------------------------------
function Registry() {
  const navigate = useNavigate();
  const [ref, setRef] = useState("");
  const [err, setErr] = useState<string | null>(null);
  return (
    <section className="inv" id="registry">
      <div className="wrap split">
        <div>
          <p className="kicker">The KORE registry</p>
          <h2 style={{ marginTop: 10 }}>
            One number, one code, one owner at a time.
          </h2>
          <p className="lede" style={{ marginTop: 18 }}>
            Scan the code inside any KORE piece and its passport opens: what it is, which number it carries, how many exist,
            and its life so far. Buy one and it lands in your space on its own. Sell one and KORE moves it to its new owner.
          </p>
          <form
            style={{ marginTop: 28, display: "grid", gap: 10, maxWidth: 520 }}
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
              <label htmlFor="home-verify">Verify a piece by its serial</label>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <input
                  id="home-verify"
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
        <PassportSample />
      </div>
    </section>
  );
}

function PassportSample() {
  return (
    <div className="passport" style={{ background: "#13294a" }} aria-label="Example of a piece passport">
      <div className="row">
        <span className="label">KORE registry</span>
        <span className="mono">KORE-001-BLU-043</span>
      </div>
      <div className="row" style={{ alignItems: "end" }}>
        <div>
          <div className="label">FORMME I · KORE Blue</div>
          <div className="big num">
            043<span style={{ fontSize: "0.45em", color: "#a3adb9" }}> / 150</span>
          </div>
        </div>
        <div className="qr">
          <PieceQR token="sample" href={typeof window !== "undefined" ? `${window.location.origin}/registry` : "/registry"} label="Example QR code" />
        </div>
      </div>
      <div>
        <div className="row label">
          <span>Owned</span>
          <span className="num">example</span>
        </div>
        <div className="meter" style={{ marginTop: 8 }}>
          <i style={{ width: "62%" }} />
        </div>
      </div>
      <div className="bar">
        <PieceBarcode serial="KORE-001-BLU-043" />
      </div>
      <div className="row label">
        <span>Build 1 · made to order</span>
        <span>Owner: A. O.</span>
      </div>
    </div>
  );
}

// 5 ------------------------------------------------------------------------------
function Permanence() {
  const runs = usePageText("home", "permanence.runs", "The first run of FORMME I in KORE Blue is 150 sets. When the 150th is sold, there will never be a 151st.");
  return (
    <section className="band" id="permanence">
      <div className="wrap split">
        <div>
          <p className="kicker">Permanence</p>
          <h2 style={{ marginTop: 10 }}>
            A run is fixed forever. <span className="soft">Damaged pieces are rebuilt, never replaced.</span>
          </h2>
          <p className="lede" style={{ marginTop: 18 }}>
            {runs}
          </p>
          <ul style={{ listStyle: "none", padding: 0, margin: "28px 0 0", display: "grid", gap: 14 }}>
            <li>
              <strong>Fixed runs.</strong> When an edition is opened its number is locked. The registry will not mint a
              single piece past it.
            </li>
            <li>
              <strong>Rebuilt under the same number.</strong> A damaged piece comes home and is remade from new. Its build
              count rises; the edition does not.
            </li>
            <li>
              <strong>Passed on.</strong> Father to son, owner to owner. KORE approves each transfer and the registry keeps
              the line.
            </li>
          </ul>
        </div>
        <div className="frame develop" style={{ aspectRatio: "4 / 5" }}>
          <img src="/house/fabric.jpg" alt="FORMME I cotton–lyocell twill, close up" loading="lazy" />
        </div>
      </div>
    </section>
  );
}

// 6 ------------------------------------------------------------------------------
function Films() {
  return (
    <section id="films">
      <div className="wrap">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "end", gap: 16, flexWrap: "wrap" }}>
          <h2>
            The KORE films. <span className="soft">The house, in motion.</span>
          </h2>
          <Link to="/collection" className="link">
            See the collection
          </Link>
        </div>
        <div className="g3" style={{ marginTop: 32 }}>
          {FILMS.map((f) => (
            <Link key={f.name} to="/collection" className="card lift" style={{ padding: 0, overflow: "hidden", background: "transparent" }} aria-label={f.name}>
              <div className="frame" style={{ aspectRatio: "3 / 4" }}>
                <LazyVideo src={f.src} poster={f.poster} className="absolute inset-0 h-full w-full" />
              </div>
              <h3 style={{ marginTop: 14 }}>{f.name}</h3>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

// 7 ------------------------------------------------------------------------------
function Membership() {
  const body = usePageText(
    "home",
    "membership.body",
    "Members access new collections first, rebuilds and repairs, and special editions open to a 25-member circle.",
  );
  return (
    <section className="surface" id="membership">
      <div className="wrap">
        <h2>
          Membership. <span className="soft">For the wardrobe you keep ten years.</span>
        </h2>
        <p className="lede" style={{ marginTop: 14 }}>
          {body}
        </p>
        <div className="g3" style={{ marginTop: 32 }}>
          {TIERS.map((t, i) => (
            <div
              key={t.slug}
              className="card lift"
              style={{
                background: i === 1 ? "var(--h-ink)" : "var(--h-bg)",
                color: i === 1 ? "var(--h-inv-ink)" : undefined,
                display: "flex",
                flexDirection: "column",
                gap: 14,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                <h3>{t.name}</h3>
                <span className="num" style={{ fontFamily: "Fraunces, serif", fontSize: "2rem" }}>
                  {t.price}
                  <span style={{ fontSize: "1rem", opacity: 0.7 }}> a month</span>
                </span>
              </div>
              <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 8, flex: 1 }}>
                {t.perks.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
              <Link to="/subscribe" search={{ tier: t.slug } as any} className={i === 1 ? "btn" : "btn ghost"} style={i === 1 ? { background: "#f3f1ec", color: "#0c2340", borderColor: "#f3f1ec" } : undefined}>
                Join {t.name}
              </Link>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// 8 ------------------------------------------------------------------------------
function Company() {
  const quote = usePageText(
    "home",
    "founder.quote",
    "Worth is derived from fit, material intelligence, construction, functional utility, and the KORE experience of ownership. We don't intend to be popular; we want to sell perfectly good clothes that'll last a really long time.",
  );
  return (
    <section id="company">
      <div className="wrap split">
        <div className="frame zoom" style={{ aspectRatio: "4 / 5" }}>
          <img src="/house/lookbook.jpg" alt="The FORMME I lookbook" loading="lazy" />
        </div>
        <div>
          <p className="kicker">The company</p>
          <h2 style={{ marginTop: 10 }}>
            A house, not a label. <span className="soft">Run like a maker of fine machines.</span>
          </h2>
          <blockquote style={{ margin: "24px 0 0", fontFamily: "Fraunces, serif", fontSize: "clamp(1.15rem,1.6vw,1.45rem)", lineHeight: 1.45 }}>
            “{quote}”
            <footer style={{ marginTop: 12, fontFamily: "Figtree, sans-serif", fontSize: "1rem", color: "var(--h-muted)" }}>
              Grey Izilein, founder
            </footer>
          </blockquote>
          <div className="g4" style={{ marginTop: 28, gridTemplateColumns: "repeat(2, 1fr)" }}>
            <Link to="/atelier" className="card lift">
              <h3>Atelier</h3>
              <p style={{ color: "var(--h-muted)", marginTop: 6 }}>Who makes KORE, and how they are paid.</p>
            </Link>
            <Link to="/manifesto" className="card lift">
              <h3>Manifesto</h3>
              <p style={{ color: "var(--h-muted)", marginTop: 6 }}>What the house believes and refuses.</p>
            </Link>
            <Link to="/journal" className="card lift">
              <h3>Journal</h3>
              <p style={{ color: "var(--h-muted)", marginTop: 6 }}>Notes from the studio and the bench.</p>
            </Link>
            <Link to="/contact" className="card lift">
              <h3>Contact</h3>
              <p style={{ color: "var(--h-muted)", marginTop: 6 }}>Orders, press, partners and fittings.</p>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
