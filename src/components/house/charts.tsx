import { useEffect, useRef, useState } from "react";
import { usePageText } from "@/lib/cms/page-content";
import { motionAllowed, useOnScreen } from "./bits";
import * as I from "./icons";

// ---------------------------------------------------------------------------
// The life of a piece, and of a wardrobe you keep.
// ---------------------------------------------------------------------------

const LIFE = [["Assigned", "A number is set aside for you"], ["In the atelier", "Your piece is being cut"], ["Made", "Sewing is finished"], ["Verified", "Checked against your order"], ["Dispatched", "On its way to you"], ["Owned", "Registered in your name"]];

const VIEWS = [
  { id: "life", label: "Life of a piece", Icon: I.Steps, line: "A registered piece carries its own record.", note: "These are the same steps you see in My space while your piece is being made." },
] as const;

function View() {
  return (
    <ol className="k-ladder">
      {LIFE.map(([n, d], i) => <li key={n} style={{ "--i": i } as React.CSSProperties}><i>{i + 1}</i><span><b>{n}</b><small>{d}</small></span></li>)}
    </ol>
  );
}

export function Plotted() {
  const title = usePageText("home", "plotted.title", "Limited production");
  const v = VIEWS[0];
  return (
    <section className="k-sec k-plotted" data-tone="paper">
      <div className="k-wrap k-half-wide">
        <div>
          <h2 className="k-h1">{title}</h2>
          <p className="k-lead">Each collection is released periodically. Each piece is intentional. User-Specific. Non-replicable.</p>
          <p className="k-mono k-view-name">{v.label}</p>
          <p className="k-small">{v.line}</p>
          <p className="k-note">{v.note}</p>
        </div>
        <div className="k-view" key={v.id}><View /></div>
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
  const title = usePageText("home", "kept.title", "Permanent by intent.");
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
