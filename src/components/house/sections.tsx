import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePageText } from "@/lib/cms/page-content";
import { FORMME_I_PRODUCT } from "@/lib/products";
import { LazyVideo } from "@/components/chrome/lazy-video";
import { Arrow, CopyButton, motionAllowed, useAutoStep, useOnScreen } from "./bits";
import * as I from "./icons";

// ---------------------------------------------------------------------------
// Doors: the 6 x 2 wall of names
// ---------------------------------------------------------------------------

const DOORS: { node: ReactNode; label: string; to: string; params?: Record<string, string> }[] = [
  { label: "FORMME", node: <b className="d-serif">FORMME</b>, to: "/collection/$slug", params: { slug: "forme" } },
  { label: "Origin", node: <b className="d-lower">origin</b>, to: "/collection/$slug", params: { slug: "origin" } },
  { label: "Ligne", node: <b className="d-italic">Ligne</b>, to: "/collection/$slug", params: { slug: "ligne" } },
  { label: "Ombre", node: <b className="d-wide">OMBRE</b>, to: "/collection/$slug", params: { slug: "ombre" } },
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
  const title = usePageText("home", "doors.title", "One house, twelve doors.");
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
// The wardrobe: a turning library of pieces
// ---------------------------------------------------------------------------

type Part = { id: string; label: string; Icon: typeof I.Clip; big: string; line: string; record: [string, string][]; tags: string[]; match: string[] };

const PARTS: Part[] = [
  { id: "outer", label: "Outer shirt", Icon: I.OuterShirt, big: "Jacket fit", line: "Cut away from the body and usually worn open.", record: [["piece", "outer shirt"], ["cut", "oversized, jacket fit"]], tags: ["Inner layer", "Trouser"], match: ["shirt", "collar"] },
  { id: "inner", label: "Inner layer", Icon: I.Tee, big: "Layer one", line: "The quiet piece the outer shirt opens onto.", record: [["piece", "inner layer"], ["worn", "under the outer shirt"]], tags: ["Outer shirt", "Trouser"], match: ["inner"] },
  { id: "trouser", label: "Trouser", Icon: I.Trouser, big: "Ankle finish", line: "Relaxed through the leg, gathered at the ankle.", record: [["piece", "trouser"], ["cut", "relaxed, cuffed"]], tags: ["Outer shirt", "Inner layer"], match: ["trouser", "hem"] },
  { id: "fabric", label: "Fabric", Icon: I.Weave, big: "Twill", line: "Breathable cotton and lyocell with a cool hand.", record: [["fabric", "cotton, lyocell"], ["weave", "twill"]], tags: ["Outer shirt", "Trouser"], match: ["fabric"] },
  { id: "buttons", label: "Clip buttons", Icon: I.Clip, big: "Matte clips", line: "They close with a press and lie flat when open.", record: [["part", "clip buttons"], ["finish", "matte"]], tags: ["Outer shirt"], match: ["button"] },
  { id: "cuffs", label: "Round cuffs", Icon: I.Cuff, big: "Built in", line: "A round cuff is part of the sleeve, not added to it.", record: [["part", "cuffs"], ["shape", "round, integrated"]], tags: ["Outer shirt"], match: ["cuff"] },
  { id: "pocket", label: "Hidden pocket", Icon: I.Pocket, big: "Side seam", line: "A zip pocket sits inside the seam, out of sight.", record: [["part", "zip pocket"], ["place", "side seam, concealed"]], tags: ["Outer shirt"], match: ["pocket"] },
  { id: "sizes", label: "Sizes", Icon: I.Tape, big: "XS to 3XL", line: "Seven sizes, each one made to order.", record: [["sizes", FORMME_I_PRODUCT.sizes.join(" ")], ["made", "to order"]], tags: ["Full set"], match: ["full"] },
];

const TILES = [
  "shirt-yellow", "trouser-blue", "collar-white-maroon", "hem-yellow", "full-blue", "button-blue", "cuff-yellow", "fabric-yellow",
  "inner-black-white", "pocket-white-maroon", "shirt-blue", "trouser-white-maroon", "collar-black-white", "hem-blue", "full-yellow", "button-white-maroon",
  "cuff-blue", "fabric-blue", "inner-blue", "pocket-yellow-black", "shirt-white-maroon", "trouser-yellow", "collar-yellow", "hem-white-maroon",
  "full-black-white", "button-yellow", "cuff-white-maroon", "fabric-black-white", "inner-white-maroon", "pocket-blue", "shirt-black", "trouser-yellow-black",
  "collar-blue", "hem-black-white", "full-white-maroon", "shirt-black-white", "trouser-black-white", "hem-yellow-black", "full-yellow-black", "shirt-yellow-black",
];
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
              <span key={t} style={{ transform: `rotateY(${lon}deg) rotateX(${-lat}deg) translateZ(var(--r)) rotateX(${lat}deg)` }}>
                <u style={{ animationDelay: `${(-80 * (360 - lon)) / 360}s` }}><img src={`/house/t-${t}.webp`} alt="" loading="lazy" decoding="async" width="84" height="84" data-off={!match.includes(t.split("-")[0]) || undefined} /></u>
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function Wardrobe() {
  const title = usePageText("home", "wardrobe.title", "The whole wardrobe");
  const body = usePageText("home", "wardrobe.body", "FORMME I is one resolved set. Every part of it, down to the button, was drawn to work with the rest.");
  const { ref, index, choose } = useAutoStep<HTMLElement>(PARTS.length, 5000);
  const p = PARTS[index];
  const json = `{\n${p.record.map(([k, v]) => `  "${k}": "${v}"`).join(",\n")}\n}`;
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
          <Link to="/product/$slug" params={{ slug: "formme-i-full-set" }} className="k-btn k-btn-soft">See FORMME I <Arrow /></Link>
        </div>
        <Library match={p.match} />
        <div className="k-parts" ref={list} role="group" aria-label="Parts of FORMME I">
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
            <div className="k-code">
              <div><span className="k-mono">Piece record</span><CopyButton text={json} label="Copy this record"><I.Copy size={14} /></CopyButton></div>
              <pre>{json}</pre>
            </div>
            <p className="k-tags"><span>Worn with</span>{p.tags.map((t) => {
              const to = PARTS.findIndex((x) => x.label === t);
              return to >= 0
                ? <button key={t} type="button" onClick={() => choose(to)}>{t}</button>
                : <Link key={t} to="/product/$slug" params={{ slug: "formme-i-full-set" }}>{t}</Link>;
            })}</p>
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
  { id: "blue", name: "KORE Blue", hex: "#173FAE" },
  { id: "yellow", name: "Signal Yellow", hex: "#D9A51A" },
  { id: "white-maroon", name: "White / Maroon", hex: "#741C2B" },
  { id: "black-white", name: "Black / White", hex: "#111111" },
  { id: "yellow-black", name: "Yellow / Black", hex: "#8A6A12" },
];
const LIFE = ["Assigned", "In the atelier", "Made", "Verified", "Dispatched", "Owned"];

function CardCut() {
  return (
    <div className="k-card">
      <div className="k-card-top"><span>Made to order</span><span><b>1</b> / 1</span></div>
      <div className="k-meter"><i style={{ width: "100%" }} /></div>
      <div className="k-card-row"><img src="/house/t-fabric-blue.webp" alt="" /><p>Principle II, your body is the standard</p><em>Your fit</em></div>
      <p className="k-marked">
        <span>Every cut is </span><mark>precise and made to order</mark><span>. It fits. It is balanced. You save your height, chest, waist, hips, inseam and shoulder once, and </span><mark style={{ transitionDelay: ".5s" }}>the atelier works from your numbers</mark><span>, not from an average. If your body changes, change the numbers. The next piece will follow them, and a piece you already own can come home to be refitted.</span>
      </p>
    </div>
  );
}

function CardLooks() {
  const [i, setI] = useState(0);
  const l = LOOKS[i];
  return (
    <div className="k-card k-card-looks">
      <div className="k-card-top"><span>One set, worn as you like</span><span><b>{i + 1}</b> / {LOOKS.length}</span></div>
      <div className="k-looks">
        <div className="k-look-img">{LOOKS.map((x, n) => <img key={x.id} src={`/house/look-${x.id}.webp`} alt={n === i ? `FORMME I in ${x.name}` : ""} data-on={n === i || undefined} loading="lazy" />)}</div>
        <div className="k-look-list" role="group" aria-label="Colour combinations">
          {LOOKS.map((x, n) => (
            <button key={x.id} type="button" aria-pressed={n === i} onClick={() => setI(n)}><i style={{ background: x.hex }} />{x.name}</button>
          ))}
          <p className="k-small k-dim">Swap the trouser and it is a different outfit. {l.name} is showing.</p>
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
      <div className="k-card-row"><img src="/house/t-button-yellow.webp" alt="" /><p>FORMME I, outer shirt</p><em>Registered</em></div>
      <ol className="k-life">
        {LIFE.map((s, i) => <li key={s} style={{ animationDelay: `${150 + i * 130}ms` }}><i /><span>{s}</span><small className="k-mono">Step {i + 1}</small></li>)}
      </ol>
    </div>
  );
}

const FEATURES = [
  { Icon: I.Tape, title: "Your body is the standard", body: "Save your measurements once. Every KORE piece is cut to them, and cut again when they change.", Card: CardCut },
  { Icon: I.Swatches, title: "Few pieces, many outfits", body: "Each collection is small on purpose. Every piece is resolved against the others, so any two work together.", Card: CardLooks },
  { Icon: I.Thread, title: "Traceable from fibre to finish", body: "A registered piece carries its own passport. Scan the code and read its record for as long as it is worn.", Card: CardLife },
];

export function Features() {
  const title = usePageText("home", "features.title", "One system, made for one person");
  const { ref, index, choose } = useAutoStep<HTMLElement>(FEATURES.length, 8000);
  const { Card } = FEATURES[index];
  return (
    <section className="k-sec k-features" data-tone="paper" ref={ref}>
      <div className="k-wrap">
        <h2 className="k-h1 k-center">{title}</h2>
        <Link to="/system" className="k-btn k-btn-ink k-mid">See the system <Arrow /></Link>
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
  const title = usePageText("home", "motion.title", "Drawn from how a body moves");
  const body = usePageText("home", "motion.body", "We start with the person, not the garment. How they stand, turn and walk decides where the cloth sits, where it falls, and where it lets go.");
  const [ref, on] = useOnScreen<HTMLDivElement>("80px");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointsRef = useRef<HTMLSpanElement>(null);
  const frameRef = useRef<HTMLSpanElement>(null);
  const [speed, setSpeed] = useState(1);
  const speedRef = useRef(1);
  speedRef.current = speed;
  const [film, setFilm] = useState(false);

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
      clock += Math.min(120, t - last) / 125 * speedRef.current;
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
          {film ? <LazyVideo src="/media/walk.mp4" className="k-motion-film" /> : <canvas ref={canvasRef} role="img" aria-label="A walking figure repeated across the panel, drawn in small points" />}
          {!film && (
            <div className="k-motion-top">
              <p><span className="k-num" ref={pointsRef}>0</span><span>Points drawn</span></p>
              <p><span className="k-num" ref={frameRef}>001 / {FRAMES}</span><span>Frame of the walk</span></p>
            </div>
          )}
          <div className="k-motion-foot">
            {!film && (
              <label className="k-speed">
                <i style={{ width: `${((speed - 0.25) / 2.75) * 100}%` }} />
                <span>Walk speed</span><span>{speed.toFixed(2)}x</span>
                <input type="range" min="0.25" max="3" step="0.25" value={speed} onChange={(e) => setSpeed(Number(e.target.value))} aria-label="Walk speed" />
              </label>
            )}
            <button type="button" className="k-mono k-showing" onClick={() => setFilm((v) => !v)}>
              <span>{film ? "Showing film" : "Showing study"}</span>
              <b><i className="k-spin" aria-hidden>{Array.from({ length: 9 }, (_, i) => <u key={i} />)}</i>{film ? "See the study" : "See the film"}</b>
            </button>
          </div>
        </div>
        <div className="k-motion-text">
          <div>
            <p className="k-lead">{body}</p>
            <Link to="/atelier" className="k-btn k-btn-soft">Visit the atelier <Arrow /></Link>
          </div>
          <dl>
            <div><dt>7 sizes</dt><dd>from XS to 3XL, each one made to order</dd></div>
            <div><dt>6 combinations</dt><dd>of outer shirt and trouser in the first release</dd></div>
            <div><dt>1 in 44 million</dt><dd>people on Earth will ever own a KORE</dd></div>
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
  { seal: { shape: "shield", lines: ["1/1"] }, name: "Made to order", body: "Your piece is cut after you ask for it, to your measurements." },
  { seal: { shape: "circle", lines: ["ENDS"] }, name: "Limited", body: "When a variant reaches its number, we stop making it. There are no restocks." },
  { seal: { shape: "circle", lines: ["LIFE", "MEND"] }, name: "Mended for life", body: "A damaged KORE piece returns home to be repaired or re-created." },
  { seal: { shape: "square", lines: ["QR", "CODE"] }, name: "Registered", body: "A registered piece carries a code that opens its own passport." },
  { seal: { shape: "square", lines: ["FIBRE", "FINISH"] }, name: "Traceable", body: "You can follow the work from the fibre through to the finish." },
  { seal: { shape: "shield", lines: ["YOU", "NEXT"] }, name: "Made to pass on", body: "A piece can be handed down, and refitted for whoever wears it next." },
];

export function Promises() {
  const title = usePageText("home", "promises.title", "Built to be kept and handed on");
  const [open, setOpen] = useState<number | null>(null);
  return (
    <section className="k-sec k-promises" data-tone="brand">
      <div className="k-wrap k-half">
        <div>
          <h2 className="k-h1">{title}</h2>
          <Link to="/manifesto" className="k-btn k-btn-solid">Read the manifesto</Link>
        </div>
        <div className="k-seals">
          {PROMISES.map((p, i) => (
            <div key={p.name} data-open={open === i || undefined}>
              <button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}><Seal {...p.seal} /><span>{p.name}</span><I.Plus /></button>
              <div className="k-seal-text"><p><b>{p.name}.</b> {p.body}</p></div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
