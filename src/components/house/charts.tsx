import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { usePageText } from "@/lib/cms/page-content";
import { DEFAULT_COLLECTIONS } from "@/lib/collections";
import { motionAllowed, useOnScreen } from "./bits";
import * as I from "./icons";

// ---------------------------------------------------------------------------
// The collection, plotted. Every value comes from KORE's own catalogue.
// ---------------------------------------------------------------------------

/** Lightness (0 to 100) and colour strength (OKLCH chroma x 100) of a hex. */
function measure(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { light: L * 100, strength: Math.hypot(A, B) * 100 };
}

const COLOURS = [
  { name: "KORE Blue", hex: "#173FAE", side: "r" },
  { name: "Signal Yellow", hex: "#D9A51A", side: "l" },
  { name: "Maroon", hex: "#741C2B", side: "r" },
  { name: "Black", hex: "#111111", side: "r" },
  { name: "White", hex: "#F5F5F3", side: "l" },
];

const OUTER = ["Yellow", "Blue", "White", "Black"];
const LOWER = ["Yellow", "Blue", "White", "Black", "Maroon"];
const RELEASED: Record<string, string> = {
  "Yellow/Yellow": "full-yellow", "Yellow/Black": "full-yellow-black", "Blue/Blue": "full-blue",
  "White/Maroon": "full-white-maroon", "Black/White": "full-black-white", "Black/Black": "shirt-black",
};

const STAGE = { atelier: 1, next: 2, showing: 3, archived: 3 } as const;
const STAGE_NAME = { atelier: "In the atelier", next: "Next chapter", showing: "Showing", archived: "Archive" } as const;

const LIFE = [["Assigned", "A number is set aside for you"], ["In the atelier", "Your piece is being cut"], ["Made", "Sewing is finished"], ["Verified", "Checked against your order"], ["Dispatched", "On its way to you"], ["Owned", "Registered in your name"]];

const VIEWS = [
  { id: "colour", label: "Colour", Icon: I.Swatches, line: "FORMME I moves between two strong colours and three quiet ones.", note: "Each point is a FORMME I colour, placed by how light it is and how strong it is." },
  { id: "pairs", label: "Combinations", Icon: I.Grid4, line: "Four outer shirts and five trousers. Six pairings were chosen for release.", note: "Filled squares are released. The empty ones are pairings we left out." },
  { id: "chapters", label: "Collections", Icon: I.Bars, line: "One collection is showing. Three more are on the way.", note: "How far each collection has come, from the atelier to release." },
  { id: "life", label: "Life of a piece", Icon: I.Steps, line: "Six steps take a piece from a reserved number to your name.", note: "These are the same steps you see in My space while your piece is being made." },
] as const;

function Axis({ y, x, yTicks, xTicks, children }: { y: string; x: string; yTicks: string[]; xTicks: string[]; children: React.ReactNode }) {
  return (
    <figure className="k-plot">
      <span className="k-mono k-plot-y">{y}</span>
      <div className="k-plot-area" style={{ "--rows": yTicks.length - 1, "--cols": xTicks.length - 1 } as React.CSSProperties}>
        {yTicks.map((t, i) => <span key={t} className="k-mono k-tick-y" style={{ bottom: `${(i / (yTicks.length - 1)) * 100}%` }}>{t}</span>)}
        {xTicks.map((t, i) => <span key={t} className="k-mono k-tick-x" style={{ left: `${(i / (xTicks.length - 1)) * 100}%` }}>{t}</span>)}
        {children}
      </div>
      <figcaption className="k-mono">{x}</figcaption>
    </figure>
  );
}

function View({ id }: { id: (typeof VIEWS)[number]["id"] }) {
  if (id === "colour") return (
    <>
    <p className="k-key" aria-hidden>{COLOURS.map((c) => <span key={c.name}><i style={{ background: c.hex }} />{c.name}</span>)}</p>
    <Axis y="Colour strength" x="Lightness (%)" yTicks={["0", "5", "10", "15", "20", "25"]} xTicks={["0", "20", "40", "60", "80", "100"]}>
      {COLOURS.map((c, i) => {
        const m = measure(c.hex);
        return (
          <span key={c.name} className="k-point" data-side={c.side} data-low={m.strength < 2 || undefined} style={{ left: `${m.light.toFixed(2)}%`, bottom: `${((m.strength / 25) * 100).toFixed(2)}%`, animationDelay: `${i * 80}ms` }}>
            <i style={{ background: c.hex }} />
            <span><b>{c.name}</b><small>{c.hex}</small></span>
          </span>
        );
      })}
    </Axis>
    </>
  );
  if (id === "pairs") return (
    <div className="k-pairs">
      <span className="k-mono k-pairs-x">Trouser</span>
      <div className="k-pairs-grid">
        <span />{LOWER.map((l) => <span key={l} className="k-mono">{l}</span>)}
        {OUTER.map((o) => [
          <span key={o} className="k-mono">{o}</span>,
          ...LOWER.map((l) => {
            const img = RELEASED[`${o}/${l}`];
            return img
              ? <Link key={o + l} to="/product/$slug" params={{ slug: "formme-i-full-set" }} aria-label={`${o} outer shirt with ${l.toLowerCase()} trouser`}><img src={`/house/t-${img}.webp`} alt="" loading="lazy" /></Link>
              : <i key={o + l} aria-hidden />;
          }),
        ])}
      </div>
      <span className="k-mono k-pairs-y">Outer shirt</span>
    </div>
  );
  if (id === "chapters") return (
    <div className="k-bars">
      {DEFAULT_COLLECTIONS.map((c, i) => (
        <Link key={c.slug} to="/collection/$slug" params={{ slug: c.slug }}>
          <span className="k-bars-top"><b>{c.name}</b><small>{STAGE_NAME[c.status]}</small></span>
          <span className="k-bar-row"><i data-live={c.status === "showing" || undefined} style={{ "--w": `${(STAGE[c.status] / 3) * 100}%`, animationDelay: `${i * 90}ms` } as React.CSSProperties} /><em className="k-num">{STAGE[c.status]}/3</em></span>
        </Link>
      ))}
    </div>
  );
  return (
    <ol className="k-ladder">
      {LIFE.map(([n, d], i) => <li key={n} style={{ "--i": i } as React.CSSProperties}><i>{i + 1}</i><span><b>{n}</b><small>{d}</small></span></li>)}
    </ol>
  );
}

export function Plotted() {
  const title = usePageText("home", "plotted.title", "Small by choice, exact by habit");
  const [i, setI] = useState(0);
  const v = VIEWS[i];
  return (
    <section className="k-sec k-plotted" data-tone="paper">
      <div className="k-wrap k-half-wide">
        <div>
          <h2 className="k-h1">{title}</h2>
          <p className="k-lead">A look at the first collection by the numbers, all of them ours.</p>
          <div className="k-views" role="group" aria-label="Choose a chart">
            {VIEWS.map((x, n) => (
              <button key={x.id} type="button" aria-pressed={n === i} aria-label={x.label} onClick={() => setI(n)}><span className="k-tile"><x.Icon /></span><span className="k-mono">{x.label}</span></button>
            ))}
          </div>
          <p className="k-mono k-view-name">{v.label}</p>
          <p className="k-small">{v.line}</p>
          <p className="k-note">{v.note}</p>
        </div>
        <div className="k-view" key={v.id}><View id={v.id} /></div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// The kept wardrobe: add one piece a year, keep every one, wear each weekly
// ---------------------------------------------------------------------------

const YEARS = 40;
const wears = (n: number) => 26 * n * (n + 1); // 52 weeks x (1 + 2 + ... + n pieces)
const LIFETIME = 52 * YEARS;
const MARK = 10;

export function Kept() {
  const title = usePageText("home", "kept.title", "A wardrobe you keep grows richer every year");
  const [ref, on] = useOnScreen<HTMLElement>("-10% 0px");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [at, setAt] = useState({ x: 0, y: 0, line: 0, cross: 0, small: false });
  const drawn = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    let raf = 0;
    const dots = Array.from({ length: 2600 }, () => ({ u: Math.random(), v: Math.random(), p: Math.random() * 6.28, a: 0.12 + Math.random() * 0.5 }));

    const paint = (t: number) => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const dpr = Math.min(2, devicePixelRatio || 1);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = getComputedStyle(canvas).color;
      const left = w < 700 ? 60 : 88;
      const right = w < 700 ? 0 : 56;
      const base = h - (w < 700 ? 200 : 265);
      const per = 84 / 2500;
      const X = (n: number) => left + (n / YEARS) * (w - left - right);
      const Y = (v: number) => base - v * per;
      const top = w < 700 ? 212 : 0; // on phones the curve stops below the legend
      const p = drawn.current;
      const end = YEARS * p;
      // Points beneath the curve: the wears themselves.
      for (const d of dots) {
        const n = YEARS * (0.12 + 0.88 * Math.sqrt(d.u));
        if (n > end) continue;
        const ceil = Math.max(top, Y(wears(n)));
        const y = base - (base - ceil) * d.v;
        ctx.globalAlpha = d.a * (0.65 + 0.35 * Math.sin(t / 900 + d.p));
        ctx.fillRect(X(n), y, 1.6, 1.6);
      }
      // The curve, dotted.
      ctx.globalAlpha = 1;
      let px = X(0);
      let py = Y(0);
      for (let n = 0; n <= end; n += 0.01) {
        const x = X(n);
        const y = Y(wears(n));
        if (y < top) break;
        if (Math.hypot(x - px, y - py) >= 3.4) { ctx.fillRect(x - 1, y - 1, 2, 2); px = x; py = y; }
      }
      return { X, Y };
    };

    const place = () => {
      const { X, Y } = paint(0);
      const cross = (-1 + Math.sqrt(1 + (4 * LIFETIME) / 26)) / 2;
      setAt({ x: X(MARK), y: Y(0), line: Y(LIFETIME), cross: X(cross), small: canvas.clientWidth < 700 });
    };
    if (!motionAllowed()) drawn.current = 1;
    place();
    let last = 0;
    let start = 0;
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      if (t - last < 33) return;
      last = t;
      if (!start) start = t - drawn.current * 1800;
      drawn.current = Math.min(1, (t - start) / 1800);
      paint(t);
    };
    if (on && motionAllowed()) raf = requestAnimationFrame(tick);
    const ro = new ResizeObserver(place);
    ro.observe(canvas);
    const mo = new MutationObserver(() => paint(performance.now()));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["style", "class"] });
    return () => { cancelAnimationFrame(raf); ro.disconnect(); mo.disconnect(); };
  }, [on]);

  return (
    <section className="k-kept" data-tone="panel" ref={ref}>
      <canvas ref={canvasRef} role="img" aria-label={`Adding one piece a year and keeping them all gives ${wears(MARK).toLocaleString("en")} wears by year ${MARK}. Wearing a single piece weekly for ${YEARS} years gives ${LIFETIME.toLocaleString("en")}.`} />
      <div className="k-wrap">
        <h2 className="k-h1">{title}</h2>
        <p className="k-mono k-legend"><span><i />Total wears, every piece kept</span><span><i />One piece, worn for {YEARS} years</span></p>
      </div>
      <div className="k-kept-axis" aria-hidden style={{ "--base": `${at.y}px` } as React.CSSProperties}>
        {[0, 2500, 5000, 7500, 10000].map((v) => <span key={v} className="k-mono k-kept-y" style={{ top: at.y - (v / 2500) * 84 }}>{v === 0 ? "0" : `${v / 1000}K`}</span>)}
        {[0, 10, 20, 30, 40].map((v) => <span key={v} className="k-mono k-kept-x" style={{ "--n": v / YEARS } as React.CSSProperties}>{v === 0 ? "Start" : at.small ? v : `Year ${v}`}</span>)}
        <i className="k-kept-line" style={{ top: at.line }} />
        {!at.small && <span className="k-mono k-kept-tag" style={{ top: at.line - 20 }}>A lifetime in one piece [{LIFETIME.toLocaleString("en")}]</span>}
        <i className="k-kept-dot" style={{ left: at.cross, top: at.line }} />
        <span className="k-mono k-kept-mark" style={{ left: at.x, top: at.y - 170, height: 170 }}>
          <b>Year {MARK}</b>{MARK} pieces kept<br />{wears(MARK).toLocaleString("en")} wears
        </span>
      </div>
      <p className="k-wrap k-note k-kept-note">An illustration, not a promise: one piece added each year, each worn once a week and never replaced.</p>
    </section>
  );
}
