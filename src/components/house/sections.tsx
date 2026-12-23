import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePageText } from "@/lib/cms/page-content";
import { LazyVideo } from "@/components/chrome/lazy-video";
import { Arrow, CopyButton, motionAllowed, useAutoStep, useOnScreen } from "./bits";
import * as I from "./icons";

// ---------------------------------------------------------------------------
// Doors: the 6 x 2 wall of names
// ---------------------------------------------------------------------------

const DOORS: { node: ReactNode; label: string; to: string; params?: Record<string, string> }[] = [
  { label: "Collections", node: <b className="d-serif">Collections</b>, to: "/collection" },
  { label: "Releases", node: <b className="d-lower">releases</b>, to: "/collection" },
  { label: "Bag", node: <b className="d-italic">Bag</b>, to: "/cart" },
  { label: "Sign in", node: <b className="d-wide">SIGN IN</b>, to: "/login" },
  { label: "The system", node: <b className="d-mono">SYSTEM/</b>, to: "/system" },
  { label: "Atelier", node: <b className="d-heavy">Atelier</b>, to: "/atelier" },
  { label: "Journal", node: <b className="d-serif d-news">The Journal</b>, to: "/journal" },
  { label: "Manifesto", node: <b className="d-tight">manifesto.</b>, to: "/manifesto" },
  { label: "Membership", node: <b className="d-caps">THE CIRCLE</b>, to: "/membership" },
  { label: "Inventory", node: <b className="d-mono d-box">INVENTORY</b>, to: "/inventory" },
  { label: "My space", node: <b className="d-italic d-heavy">My Space</b>, to: "/dashboard" },
  { label: "Contact", node: <b className="d-lower d-light">contact</b>, to: "/contact" },
];

export function Doors() {
  const title = usePageText("home", "doors.title", "The House — Collections");
  return (
    <section className="k-sec k-doors" data-tone="paper">
      <div className="k-wrap">
        <p className="k-h3 k-center">{title}</p>
        <div className="k-doors-grid">
          {DOORS.map((d) => (
            <Link key={d.label} to={d.to as any} params={d.params as any} aria-label={d.label}>{d.node}<Arrow /></Link>
          ))}
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// The people: a turning library of models
// ---------------------------------------------------------------------------

type Part = { id: string; label: string; Icon: typeof I.Clip; big: string; line: string; match: string[] };

const PARTS: Part[] = [
  { id: "layer", label: "Modular", Icon: I.Grid4, big: "Modular Layering", line: "Every piece interacts with the next through proportion and geometry. Nothing is designed in isolation; the system's design is the KORE product.", match: ["01", "03", "05", "face-09", "face-10"] },
  { id: "cut", label: "Precision", Icon: I.Tape, big: "Precision Cut", line: "Tailored forms designed to showcase style without excess. The silhouette is resolved at the pattern stage; built from scratch for each person's frame.", match: ["07", "12", "13", "face-02"] },
  { id: "timeless", label: "Timeless", Icon: I.Steps, big: "Timeless Design", line: "Structural silhouettes that outlast trends. Our KORE designs make each piece as relevant now as it will be fashionable five years later.", match: ["04", "06", "09", "face-06"] },
  { id: "logic", label: "System", Icon: I.Weave, big: "System Logic", line: "Fabric weight, hem length, and proportion are coordinated across the full collection. Owning more than two KORE products is a wardrobe system statement.", match: ["14", "15", "16", "face-05", "face-04"] },
  { id: "fit", label: "Fit", Icon: I.House, big: "Structured Fit", line: "Dense weave construction providing architectural hold and refined drape. The fabric has memory and retains the cut.", match: ["02", "08", "face-01", "face-08"] },
  { id: "durability", label: "Durability", Icon: I.Thread, big: "Durability", line: "Long-life construction methods preserve silhouette integrity. Built for years of wear.", match: ["10", "11", "17", "face-03", "face-07", "face-11"] },
];

const two = (i: number) => String(i + 1).padStart(2, "0");
const FACES = [...Array.from({ length: 17 }, (_, i) => `/people/${two(i)}.webp`), ...Array.from({ length: 11 }, (_, i) => `/photos/face-${two(i)}.webp`)];
// Forty places on the globe, spread so that neighbours differ.
const TILES = Array.from({ length: 40 }, (_, i) => FACES[(i * 9) % FACES.length]);
const RINGS = 5;
const PER = TILES.length / RINGS;

function Library({ match }: { match: string[] }) {
  const [ref, on] = useOnScreen<HTMLDivElement>("100px");
  return (
    <div className="k-lib" ref={ref} aria-hidden>
      <div className="k-lib-stage">
        <div className="k-lib-globe" data-run={on || undefined}>
          {TILES.map((t, i) => {
            const ring = Math.floor(i / PER);
            const lat = (ring - (RINGS - 1) / 2) * 23;
            const lon = ((i % PER) + (ring % 2) / 2) * (360 / PER);
            return (
              <span key={i} style={{ transform: `rotateY(${lon}deg) rotateX(${-lat}deg) translateZ(var(--r)) rotateX(${lat}deg)` }}>
                <u style={{ animationDelay: `${(-80 * (360 - lon)) / 360}s` }}><img src={t} alt="" loading="lazy" decoding="async" width="80" height="106" data-off={!match.some((m) => t.endsWith(`/${m}.webp`)) || undefined} /></u>
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function Wardrobe() {
  const title = usePageText("home", "wardrobe.title", "Architectural Construction");
  const body = usePageText("home", "wardrobe.body", "Every piece in the collection is resolved against the others: cut, weight, hem. Wear any combination.");
  const { ref, index, choose } = useAutoStep<HTMLElement>(PARTS.length, 5000);
  const p = PARTS[index];
  const list = useRef<HTMLDivElement>(null);

  // On phones the list scrolls sideways; keep the live item in view.
  useEffect(() => {
    const l = list.current;
    const b = l?.children[index] as HTMLElement | undefined;
    if (l && b && l.scrollWidth > l.clientWidth) l.scrollTo({ left: b.offsetLeft - l.clientWidth / 3, behavior: "smooth" });
  }, [index]);

  return (
    <section className="k-sec k-wardrobe" id="wardrobe" data-tone="paper" ref={ref}>
      <div className="k-wrap">
        <div className="k-wardrobe-head">
          <h2 className="k-h1">{title}</h2>
          <p className="k-lead">{body}</p>
          <Link to="/manifesto" className="k-btn k-btn-soft">Read Manifesto <Arrow /></Link>
        </div>
        <Library match={p.match} />
        <div className="k-parts" ref={list} role="group" aria-label="Architectural Construction">
          {PARTS.map((x, i) => (
            <button key={x.id} type="button" aria-pressed={i === index} onClick={() => choose(i)}>
              <span className="k-tile"><x.Icon /></span><span className="k-mono">{x.label}</span>
            </button>
          ))}
        </div>
        <div className="k-part-card">
          <div className="k-part-in" key={p.id}>
            <p className="k-h1">{p.big}</p>
            <p className="k-small">{p.line}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Features: three promises, one stage
// ---------------------------------------------------------------------------

const LOOKS = [
  { id: "face-04", name: "Modular layering" },
  { id: "face-02", name: "Limited production" },
  { id: "face-03", name: "Engineered for form" },
  { id: "face-06", name: "Architectural cut" },
  { id: "face-05", name: "Wardrobe systems" },
];
const LIFE = ["Assigned", "In the atelier", "Made", "Verified", "Dispatched", "Owned"];

function CardCut() {
  return (
    <div className="k-card">
      <div className="k-card-top"><span>Intelligent casualwear</span><span><b>1</b> / 1</span></div>
      <div className="k-meter"><i style={{ width: "100%" }} /></div>
      <div className="k-card-row"><img src="/photos/face-04.webp" alt="" /><p>Your body is the standard</p><em>Made to order</em></div>
      <p className="k-marked">
        <span>Every KORE product is designed to fit. </span><mark>One variant of each collection is made available at a thin limit.</mark><span> Only about 1 in 44 million people will ever own a KORE. </span><mark style={{ transitionDelay: ".5s" }}>The product information is only accessible to the KORE owner</mark><span> and can be passed down across generations.</span>
      </p>
    </div>
  );
}

function CardLooks() {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!motionAllowed()) return;
    const t = setTimeout(() => setI((n) => (n + 1) % LOOKS.length), 3000);
    return () => clearTimeout(t);
  }, [i]);
  return (
    <div className="k-card k-card-looks">
      <div className="k-card-top"><span>Wardrobe systems</span><span><b>{i + 1}</b> / {LOOKS.length}</span></div>
      <div className="k-looks">
        <div className="k-look-img">{LOOKS.map((x, n) => <img key={x.id} src={`/photos/${x.id}.webp`} alt="" data-on={n === i || undefined} loading="lazy" />)}</div>
        <div className="k-look-list" role="group" aria-label="Wardrobe systems">
          {LOOKS.map((x, n) => (
            <button key={x.id} type="button" aria-pressed={n === i} onClick={() => setI(n)}><i style={{ backgroundImage: `url(/photos/${x.id}.webp)`, backgroundSize: "cover" }} />{x.name}</button>
          ))}
        </div>
      </div>
    </div>
  );
}

function CardLife() {
  return (
    <div className="k-card">
      <div className="k-card-top"><span>Piece passport, example</span><span><b>6</b> / 6</span></div>
      <div className="k-meter"><i style={{ width: "100%" }} /></div>
      <div className="k-card-row"><img src="/photos/face-02.webp" alt="" /><p>Your piece</p><em>Registered</em></div>
      <ol className="k-life">
        {LIFE.map((s, i) => <li key={s} style={{ animationDelay: `${150 + i * 130}ms` }}><i /><span>{s}</span><small className="k-mono">Step {i + 1}</small></li>)}
      </ol>
    </div>
  );
}

const FEATURES = [
  { Icon: I.Tape, title: "Intelligent", body: "Every piece is intentionally functional. Nothing exists for fashion's sake. Each resolves into the next.", Card: CardCut },
  { Icon: I.Swatches, title: "Engineered", body: "Cut, fabric and finish are tested for years of wear. Our form is the residue of function.", Card: CardLooks },
  { Icon: I.Thread, title: "Luxurious", body: "Each collection is released periodically. Each piece is intentional. User-Specific. Non-replicable.", Card: CardLife },
];

export function Features() {
  const title = usePageText("home", "features.title", "Intelligent wardrobe systems");
  const { ref, index, choose } = useAutoStep<HTMLElement>(FEATURES.length, 8000);
  const { Card } = FEATURES[index];
  return (
    <section className="k-sec k-features" data-tone="paper" ref={ref}>
      <div className="k-wrap">
        <h2 className="k-h1 k-center">{title}</h2>
        <Link to="/system" className="k-btn k-btn-ink k-mid">The System <Arrow /></Link>
        <div className="k-features-grid">
          <div className="k-features-list">
            {FEATURES.map((f, i) => (
              <button key={f.title} type="button" aria-pressed={i === index} onClick={() => choose(i)}>
                <span className="k-tile"><f.Icon /></span>
                <strong>{f.title}</strong>
                <span className="k-body">{f.body}</span>
              </button>
            ))}
          </div>
          <div className="k-features-text" key={`t${index}`} aria-live="off">
            <h3>{FEATURES[index].title}</h3><p className="k-body">{FEATURES[index].body}</p>
          </div>
          <div className="k-stage" onPointerDown={() => choose(index)}><div key={index} className="k-stage-in"><Card /></div></div>
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Motion study: a runway walk redrawn in points
// ---------------------------------------------------------------------------

const FRAMES = 165;
const FW = 96;
const FH = 108;

export function Motion() {
  const title = usePageText("home", "motion.title", "Engineered for the body that moves with purpose.");
  const body = usePageText("home", "motion.body", "Tailored forms designed to showcase style without excess. The silhouette is resolved at the pattern stage; built from scratch for each person's frame.");
  const [ref, on] = useOnScreen<HTMLDivElement>("80px");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointsRef = useRef<HTMLSpanElement>(null);
  const frameRef = useRef<HTMLSpanElement>(null);
  const [film, setFilm] = useState(false);
  useEffect(() => {
    if (!on || !motionAllowed()) return;
    const t = setTimeout(() => setFilm((v) => !v), 9000);
    return () => clearTimeout(t);
  }, [on, film]);

  useEffect(() => {
    if (!on || film) return;
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    let raf = 0;
    let dead = false;
    let frames: Uint8Array[] = [];
    let clock = 60;
    let last = 0;
    const img = new Image();
    img.src = "/house/walk-study.png";
    img.onload = () => {
      if (dead) return;
      const c = document.createElement("canvas");
      c.width = img.width; c.height = img.height;
      const x = c.getContext("2d", { willReadFrequently: true })!;
      x.drawImage(img, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height).data;
      frames = Array.from({ length: FRAMES }, (_, f) => {
        const ox = (f % 15) * FW;
        const oy = Math.floor(f / 15) * FH;
        const out = new Uint8Array(FW * FH);
        for (let j = 0; j < FH; j++) for (let i = 0; i < FW; i++) out[j * FW + i] = d[((oy + j) * c.width + ox + i) * 4];
        return out;
      });
      draw(0);
    };

    const draw = (t: number) => {
      if (dead) return;
      if (motionAllowed()) raf = requestAnimationFrame(draw);
      if (t - last < 45 && last) return;
      clock += Math.min(120, t - last) / 125;
      last = t;
      const dpr = Math.min(2, devicePixelRatio || 1);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = getComputedStyle(canvas).color;

      // Square cells; every other source row and column keeps the points crisp.
      const cell = Math.max(3.2, (h * 0.86) / (FH / 2));
      const size = cell * 0.52;
      const figW = (FW / 2) * cell;
      const gap = figW * 0.62;
      const n = Math.max(2, Math.ceil(w / gap) + 1);
      const top = h * 0.07;
      let lit = 0;
      ctx.globalAlpha = 0.1;
      for (let y = top % cell; y < h; y += cell * 2) for (let x = 0; x < w; x += cell * 2) ctx.fillRect(x, y, 1, 1);
      for (let k = n - 1; k >= 0; k--) {
        const f = frames[((Math.floor(clock) - k * 11) % FRAMES + FRAMES) % FRAMES];
        const ox = w - figW * 0.9 - k * gap;
        ctx.globalAlpha = k === 0 ? 1 : Math.max(0.16, 0.62 - k * 0.07);
        for (let j = 0; j < FH; j += 2) for (let i = 0; i < FW; i += 2) {
          const v = f[j * FW + i];
          if (v < 90) continue;
          const s = size * (0.55 + v / 560);
          ctx.fillRect(ox + (i / 2) * cell, top + (j / 2) * cell, s, s);
          lit++;
        }
      }
      ctx.globalAlpha = 1;
      if (pointsRef.current) pointsRef.current.textContent = lit.toLocaleString("en");
      if (frameRef.current) frameRef.current.textContent = `${String((Math.floor(clock) % FRAMES) + 1).padStart(3, "0")} / ${FRAMES}`;
    };
    return () => { dead = true; cancelAnimationFrame(raf); };
  }, [on, film]);

  return (
    <section className="k-sec" data-tone="paper">
      <div className="k-wrap">
        <h2 className="k-h1">{title}</h2>
        <div className="k-motion" ref={ref}>
          {film ? <LazyVideo src="/media/face-man.mp4" className="k-motion-film" /> : <canvas ref={canvasRef} role="img" aria-label="A walking figure repeated across the panel, drawn in small points" />}
          {!film && (
            <div className="k-motion-top">
              <p><span className="k-num" ref={pointsRef}>0</span><span>Points drawn</span></p>
              <p><span className="k-num" ref={frameRef}>001 / {FRAMES}</span><span>Frame of the walk</span></p>
            </div>
          )}
        </div>
        <div className="k-motion-text">
          <div>
            <p className="k-lead">{body}</p>
            <Link to="/atelier" className="k-btn k-btn-soft">Visit the atelier <Arrow /></Link>
          </div>
          <dl>
            <div><dt>∞</dt><dd>Modular Combinations</dd></div>
            <div><dt>0×</dt><dd>Restocks — Ever</dd></div>
            <div><dt>1 in 44 million</dt><dd>people on Earth will ever own KORE</dd></div>
          </dl>
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Promises: six seals on the brand field
// ---------------------------------------------------------------------------

function Seal({ shape, lines }: { shape: "shield" | "circle" | "square"; lines: [string, string?] }) {
  const d = { shield: "M12 12h58v34c0 12-12 20-29 25-17-5-29-13-29-25z", circle: "M41 9a32 32 0 1 1 0 64 32 32 0 0 1 0-64z", square: "M12 12h58v58H12z" }[shape];
  const pts = { shield: [[12, 12], [70, 12], [41, 71]], circle: [[41, 9], [73, 41], [41, 73], [9, 41]], square: [[12, 12], [70, 12], [70, 70], [12, 70]] }[shape];
  return (
    <svg viewBox="7 6 68 68" className="k-seal" fill="none" stroke="currentColor" aria-hidden>
      <path d={d} />
      {pts.map(([x, y]) => <path key={`${x}${y}`} fill="currentColor" stroke="none" d={`M${x - 2.5} ${y - 2.5}h5v5h-5z`} />)}
      {lines[1]
        ? <><text x="42" y="34">{lines[0]}</text><path d="M29 41h24" strokeWidth=".8" /><text x="42" y="53">{lines[1]}</text></>
        : <text x="42" y="44">{lines[0]}</text>}
    </svg>
  );
}

const PROMISES: { seal: Parameters<typeof Seal>[0]; name: string; body: string }[] = [
  { seal: { shape: "shield", lines: ["I"] }, name: "Less, is more", body: "We release outfits in collections with minimal choice variants. All are engineered to last, stubbornly." },
  { seal: { shape: "circle", lines: ["II"] }, name: "Your body is the standard", body: "Every cut is precise and made to order. It fits. It's balanced. It feels so... so... very cool." },
  { seal: { shape: "circle", lines: ["III"] }, name: "Real Material Intelligence", body: "Long-staple fibres, mineral dyes, parts that patinas. The customer is the brand. The name is our business." },
  { seal: { shape: "square", lines: ["IV"] }, name: "Transparent Processes", body: "We favour new artists, a few named ateliers, and provide you full traceability from fibre to finish." },
  { seal: { shape: "square", lines: ["V"] }, name: "Repair, don't replace", body: "Lifetime mending. We don't restock, we re-create. A KORE damaged product returns home." },
  { seal: { shape: "shield", lines: ["1/1"] }, name: "Ownership", body: "KORE is ushering in a new era of ownership. Once you own your KORE, no one else will ever own an identical KORE product." },
];

export function Promises() {
  const title = usePageText("home", "promises.title", "Five principles. One garment at a time.");
  const [open, setOpen] = useState<number | null>(null);
  return (
    <section className="k-sec k-promises" data-tone="brand">
      <div className="k-wrap k-half">
        <div>
          <h2 className="k-h1">{title}</h2>
          <Link to="/manifesto" className="k-btn k-btn-solid">Read Manifesto</Link>
        </div>
        <div className="k-seals">
          {PROMISES.map((p, i) => (
            <div key={p.name} data-open={open === i || undefined}>
              <button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}><Seal {...p.seal} /><span>{p.name}</span><I.Plus /></button>
              <div className="k-seal-text"><p><b>{p.name}</b><br /> {p.body}</p></div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
