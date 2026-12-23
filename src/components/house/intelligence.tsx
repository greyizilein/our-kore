import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { usePageText } from "@/lib/cms/page-content";
import { Arrow, motionAllowed, useAutoStep, useOnScreen } from "./bits";
import * as I from "./icons";

// The intelligence behind the house: a map of what happens to a piece, and four
// charts that show what that guarantees. Nothing here is a live figure; every
// chart draws a rule, and examples say that they are examples.

// ---------------------------------------------------------------------------
// The map
// ---------------------------------------------------------------------------

// built: the registry code does this. Otherwise it is still being built.
type Node = { id: string; name: string; line: string; built: boolean; lat: number; lon: number };

const NODES: Node[] = [
  { id: "fit", name: "Fit", line: "Your measurements are saved once, and every piece is cut to them.", built: true, lat: 28, lon: 0 },
  { id: "concierge", name: "Concierge", line: "An AI that knows your pieces and answers for the house.", built: false, lat: -18, lon: 45 },
  { id: "edition", name: "Edition", line: "An edition's total is set once. The registry refuses one more.", built: true, lat: 42, lon: 90 },
  { id: "number", name: "Number", line: "A piece takes the lowest free number when it is paid for, and keeps it for life.", built: true, lat: -34, lon: 135 },
  { id: "passport", name: "Passport", line: "Every piece carries a code that opens its own record.", built: true, lat: 14, lon: 180 },
  { id: "verify", name: "Verification", line: "Scan the code and the record says what the piece is. Each scan is logged.", built: true, lat: -12, lon: 225 },
  { id: "transfer", name: "Transfer", line: "Ownership moves only when KORE approves it, and the history stays.", built: true, lat: 36, lon: 270 },
  { id: "rebuild", name: "Rebuild", line: "A damaged piece returns and is re-created under the same number.", built: true, lat: -30, lon: 315 },
];

const RAD = Math.PI / 180;
const unit = (lat: number, lon: number) => [Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lon * RAD)] as const;

function Graph({ active }: { active: number }) {
  const [ref, on] = useOnScreen<HTMLDivElement>("80px");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const target = useRef(0);
  const current = useRef(0);
  const chosen = useRef(active);
  const redraw = useRef<() => void>(() => {});
  chosen.current = active;
  target.current = -NODES[active].lon * RAD;

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    // Points spread evenly over a sphere, joined to their near neighbours.
    const N = 520;
    const pts = Array.from({ length: N }, (_, i) => {
      const y = 1 - (2 * (i + 0.5)) / N;
      const r = Math.sqrt(1 - y * y);
      const a = i * 2.39996;
      return [r * Math.sin(a), y, r * Math.cos(a)] as const;
    });
    const links: [number, number][] = [];
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
      const d = (pts[i][0] - pts[j][0]) ** 2 + (pts[i][1] - pts[j][1]) ** 2 + (pts[i][2] - pts[j][2]) ** 2;
      if (d < 0.038) links.push([i, j]);
    }
    const stream = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), v: 0.00004 + Math.random() * 0.00012, l: 3 + Math.random() * 16 }));
    let raf = 0;
    let last = 0;

    const draw = (t: number) => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const dpr = Math.min(2, devicePixelRatio || 1);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const ink = getComputedStyle(canvas).color;
      const signal = getComputedStyle(canvas).getPropertyValue("--signal") || "#f6c945";
      const narrow = w < 700;
      const R = narrow ? w * 0.4 : Math.min(h * 0.43, w * 0.3);
      const cx = narrow ? w / 2 : w - R - 80;
      const cy = narrow ? h * 0.55 : h / 2;

      // Turn towards the chosen part, with a slow drift.
      let gap = target.current - current.current;
      gap = Math.atan2(Math.sin(gap), Math.cos(gap));
      current.current += motionAllowed() ? gap * 0.05 : gap;
      const spin = current.current + (motionAllowed() ? Math.sin(t / 4000) * 0.12 : 0);
      const tilt = 0.22;
      const project = (p: readonly [number, number, number]) => {
        const x = p[0] * Math.cos(spin) + p[2] * Math.sin(spin);
        const z0 = -p[0] * Math.sin(spin) + p[2] * Math.cos(spin);
        const y = p[1] * Math.cos(tilt) - z0 * Math.sin(tilt);
        const z = p[1] * Math.sin(tilt) + z0 * Math.cos(tilt);
        return [cx + x * R, cy - y * R, z] as const;
      };

      ctx.fillStyle = ink;
      ctx.strokeStyle = ink;
      // What flows in: orders, scans, requests.
      for (const s of stream) {
        const x = ((s.x + t * s.v) % 1) * (narrow ? w : cx - R * 0.6);
        ctx.globalAlpha = 0.35;
        ctx.fillRect(x, s.y * h, s.l, 1);
      }
      const q = pts.map(project);
      ctx.lineWidth = 0.7;
      for (const [a, b] of links) {
        ctx.globalAlpha = 0.04 + Math.max(0, (q[a][2] + q[b][2]) / 2) * 0.22;
        ctx.beginPath(); ctx.moveTo(q[a][0], q[a][1]); ctx.lineTo(q[b][0], q[b][1]); ctx.stroke();
      }
      for (const [x, y, z] of q) {
        ctx.globalAlpha = 0.18 + Math.max(0, z) * 0.6;
        ctx.fillRect(x - 0.8, y - 0.8, 1.6, 1.6);
      }

      const on_ = NODES.map((n) => project(unit(n.lat, n.lon)));
      const c = chosen.current;
      ctx.font = "11px 'Geist Mono', ui-monospace, monospace";
      ctx.textBaseline = "middle";
      on_.forEach(([x, y, z], i) => {
        const sel = i === c;
        const [nx, ny, nz] = on_[(i + 1) % NODES.length];
        // A record travels from each part to the next.
        ctx.globalAlpha = Math.max(0.08, (z + nz) * 0.18) + (sel ? 0.4 : 0);
        ctx.strokeStyle = sel ? signal : ink;
        const mx = (x + nx) / 2 + (cx - (x + nx) / 2) * -0.25;
        const my = (y + ny) / 2 + (cy - (y + ny) / 2) * -0.25;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(mx, my, nx, ny); ctx.stroke();
        const k = motionAllowed() ? (t / 2400 + i * 0.13) % 1 : 0.5;
        ctx.fillStyle = signal;
        ctx.fillRect((1 - k) ** 2 * x + 2 * (1 - k) * k * mx + k * k * nx - 2, (1 - k) ** 2 * y + 2 * (1 - k) * k * my + k * k * ny - 2, 4, 4);

        ctx.fillStyle = sel ? signal : ink;
        ctx.globalAlpha = sel ? 1 : Math.max(0.2, 0.3 + z * 0.7);
        const size = sel ? 12 : 7;
        ctx.fillRect(x - size / 2, y - size / 2, size, size);
        if (z > -0.1 || sel) {
          const text = NODES[i].name.toUpperCase();
          const tw = ctx.measureText(text).width;
          const tx = Math.min(Math.max(8, x + 12), w - tw - 8);
          if (sel) { ctx.fillRect(tx - 5, y - 10, tw + 10, 20); ctx.fillStyle = "#000"; }
          ctx.fillText(text, tx, y + 0.5);
        }
      });
      ctx.globalAlpha = 1;
    };
    redraw.current = () => draw(performance.now());

    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      if (t - last < 33) return;
      last = t;
      draw(t);
    };
    redraw.current();
    if (on && motionAllowed()) raf = requestAnimationFrame(tick);
    const ro = new ResizeObserver(() => redraw.current());
    ro.observe(canvas);
    const mo = new MutationObserver(() => redraw.current());
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["style", "class"] });
    return () => { cancelAnimationFrame(raf); ro.disconnect(); mo.disconnect(); };
  }, [on]);

  // With motion turned off there is no loop, so a new choice is drawn once.
  useEffect(() => { if (!motionAllowed()) redraw.current(); }, [active]);

  return (
    <div className="k-graph-canvas" ref={ref}>
      <canvas ref={canvasRef} role="img" aria-label="A map of how a KORE piece is handled: fit, concierge, edition, number, passport, verification, transfer and rebuild, joined in a loop." />
    </div>
  );
}

export function Architecture() {
  const title = usePageText("home", "architecture.title", "The intelligence behind every piece");
  const body = usePageText("home", "architecture.body", "Everyone already sews. KORE offers ownership that can be proved: one number, one record, for the life of the piece.");
  const { ref, index, choose } = useAutoStep<HTMLElement>(NODES.length, 4200);
  const n = NODES[index];
  return (
    <section className="k-sec" data-tone="paper" id="intelligence" ref={ref}>
      <div className="k-wrap">
        <h2 className="k-h1 max-w-[760px]">{title}</h2>
        <div className="k-graph">
          <div className="k-graph-top">
            <p><b className="k-num">1</b><span>Number per piece, for life</span></p>
            <p><b className="k-num">0</b><span>Restocks, ever</span></p>
          </div>
          <Graph active={index} />
          <div className="k-graph-note" key={n.id}>
            <p className="k-mono">{String(index + 1).padStart(2, "0")} / {n.name}</p>
            <p>{n.line}</p>
            <p className="k-mono k-graph-state" data-built={n.built || undefined}><i />{n.built ? "In the registry" : "Being built"}</p>
          </div>
        </div>
        <div className="k-graph-tabs" role="group" aria-label="Parts of the system">
          {NODES.map((x, i) => <button key={x.id} type="button" aria-pressed={i === index} onClick={() => choose(i)}>{x.name}</button>)}
        </div>
        <div className="k-graph-text">
          <div>
            <p className="k-lead">{body}</p>
            <Link to="/system" className="k-btn k-btn-soft">See the system <Arrow /></Link>
          </div>
          <dl>
            <div><dt>1 in 44 million</dt><dd>people on Earth will ever own KORE</dd></div>
            <div><dt>Locked</dt><dd>an edition's total can never be raised</dd></div>
            <div><dt>For life</dt><dd>repaired or re-created under the same number</dd></div>
          </dl>
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// The proof: four charts
// ---------------------------------------------------------------------------

const label = { fontFamily: "var(--font-mono)", fontSize: 11, fill: "currentColor", letterSpacing: ".04em" } as const;

/** 8 billion people at 1 in 44 million is about 180: one dot each. */
function Odds() {
  const cols = 14;
  return (
    <svg viewBox="0 0 560 420" role="img" aria-label="182 dots, one for each person on Earth who will ever own KORE at one in 44 million. One is marked.">
      {Array.from({ length: 182 }, (_, i) => {
        const me = i === 6 * cols + 7;
        return <rect key={i} className="k-dot" style={{ animationDelay: `${i * 6}ms` }} x={20 + (i % cols) * 40} y={16 + Math.floor(i / cols) * 29} width={me ? 16 : 8} height={me ? 16 : 8} fill={me ? "var(--signal)" : "var(--brand-text)"} opacity={me ? 1 : 0.55} transform={me ? "translate(-4 -4)" : undefined} />;
      })}
      <text x="20" y="408" {...label}>ABOUT 180 PEOPLE, IN A WORLD OF 8 BILLION</text>
    </svg>
  );
}

/** An example edition of 100, against ordinary stock that is topped up. */
function Supply() {
  const x = (m: number) => 50 + m * 20;
  const y = (v: number) => 360 - v * 0.8;
  const kore = [0, 22, 41, 58, 72, 85, 94, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100];
  const other = [0, 60, 90, 90, 150, 180, 180, 240, 260, 260, 300, 330, 330, 370, 400, 400];
  const path = (a: number[]) => a.map((v, i) => `${i ? "L" : "M"}${x(i)} ${y(v)}`).join("");
  return (
    <svg viewBox="0 0 560 420" role="img" aria-label="Illustration: an edition of 100 stops at 100 and stays there, while restocked clothing keeps rising.">
      {[0, 100, 200, 300, 400].map((v) => <g key={v}><path d={`M50 ${y(v)}H540`} stroke="currentColor" opacity=".12" /><text x="12" y={y(v) + 4} {...label} opacity=".6">{v}</text></g>)}
      <path className="k-line" pathLength={1} d={path(other)} fill="none" stroke="currentColor" opacity=".35" strokeWidth="1.5" />
      <path className="k-line" pathLength={1} d={path(kore)} fill="none" stroke="var(--brand-text)" strokeWidth="3" />
      <rect x={x(7) - 6} y={y(100) - 6} width="12" height="12" fill="var(--signal)" />
      <text x={x(7) + 12} y={y(100) - 12} {...label}>CLOSED AT 100, FOR GOOD</text>
      <text x={x(15) - 8} y={y(400) - 10} textAnchor="end" {...label} opacity=".6">RESTOCKED CLOTHING</text>
      <text x="50" y="392" {...label} opacity=".6">RELEASE</text><text x="540" y="392" textAnchor="end" {...label} opacity=".6">LATER</text>
      <text x="50" y="414" {...label} opacity=".6">PIECES IN THE WORLD. AN ILLUSTRATION.</text>
    </svg>
  );
}

const STEPS = [["Made", "Build 1"], ["Worn", "Yours"], ["Returned", "Damaged"], ["Re-created", "Build 2"], ["Passed on", "New owner"], ["Re-created", "Build 3"]];

/** One number through its life. */
function Permanence() {
  return (
    <ol className="k-chain" aria-label="An example record: the same number is made, worn, returned, re-created and passed on.">
      {STEPS.map(([a, b], i) => (
        <li key={i} style={{ animationDelay: `${i * 120}ms` }}><span className="k-mono">No. 007</span><b>{a}</b><small>{b}</small></li>
      ))}
    </ol>
  );
}

/** Ownership moving from person to person, always through the house. */
function Ownership() {
  const owners = [[90, 90, "OWNER I"], [280, 300, "OWNER II"], [470, 90, "OWNER III"]] as const;
  const gates = [[185, 195], [375, 195]] as const;
  return (
    <svg viewBox="0 0 560 420" role="img" aria-label="Ownership passes from the first owner to the second and third. KORE approves each transfer and the record keeps them all.">
      <path className="k-line" pathLength={1} d="M90 90L185 195L280 300L375 195L470 90" fill="none" stroke="var(--brand-text)" strokeWidth="2" />
      {owners.map(([x, y, t]) => <g key={t}><rect x={x - 26} y={y - 26} width="52" height="52" fill="var(--brand)" /><text x={x} y={y + 4} textAnchor="middle" {...label} style={{ ...label, fill: "var(--on-brand)", fontSize: 13 }}>{t.split(" ")[1]}</text><text x={x} y={y < 200 ? y - 40 : y + 48} textAnchor="middle" {...label}>{t}</text></g>)}
      {gates.map(([x, y]) => <g key={x}><rect x={x - 9} y={y - 9} width="18" height="18" fill="var(--signal)" transform={`rotate(45 ${x} ${y})`} /><text x={x} y={y - 26} textAnchor="middle" {...label}>KORE APPROVES</text></g>)}
      <path d="M40 380H520" stroke="currentColor" opacity=".25" />
      <text x="280" y="406" textAnchor="middle" {...label} opacity=".7">ONE PASSPORT. EVERY OWNER STAYS ON IT.</text>
    </svg>
  );
}

const VIEWS = [
  { id: "odds", label: "Uncommon", Icon: I.Grid4, line: "We want to be uncommon among uncommon people.", note: "Worked out from 1 in 44 million and a world of about 8 billion people.", View: Odds },
  { id: "supply", label: "Never restocked", Icon: I.Bars, line: "When an edition reaches its number, it is closed.", note: "An example edition of 100. The lines show the rule, not sales.", View: Supply },
  { id: "life", label: "One number for life", Icon: I.Steps, line: "A damaged piece comes home and is re-created under the same number.", note: "An example record.", View: Permanence },
  { id: "owner", label: "Ownership", Icon: I.Swatches, line: "A piece can change hands. KORE approves it and the record keeps the history.", note: "How a transfer works in the registry.", View: Ownership },
] as const;

export function Proof() {
  const title = usePageText("home", "proof.title", "Rarity you can check");
  const sub = usePageText("home", "proof.sub", "Uniqueness should be uncommon.");
  const { ref, index, choose } = useAutoStep<HTMLElement>(VIEWS.length, 7000);
  const v = VIEWS[index];
  return (
    <section className="k-sec k-plotted" data-tone="paper" ref={ref}>
      <div className="k-wrap k-half-wide">
        <div>
          <h2 className="k-h1">{title}</h2>
          <p className="k-lead">{sub}</p>
          <div className="k-views" role="group" aria-label="Choose a chart">
            {VIEWS.map((x, i) => (
              <button key={x.id} type="button" aria-pressed={i === index} aria-label={x.label} onClick={() => choose(i)}><span className="k-tile"><x.Icon /></span></button>
            ))}
          </div>
          <p className="k-mono k-view-name">{v.label}</p>
          <p className="k-small">{v.line}</p>
          <p className="k-note">{v.note}</p>
        </div>
        <div className="k-view k-proof" key={v.id}><v.View /></div>
      </div>
    </section>
  );
}
