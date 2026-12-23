import { useEffect, useRef } from "react";
import { motionAllowed } from "./bits";

type Seg = [number, number, number, number];

/** The corner of a room, drawn as a dotted grid behind the hero. Light runs along its lines. */
export function Room() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    let raf = 0;
    let w = 0;
    let h = 0;
    let lines: Seg[] = [];
    let still: HTMLCanvasElement | null = null;
    let sparks: { s: Seg; t: number; v: number }[] = [];

    const build = () => {
      const dpr = Math.min(2, devicePixelRatio || 1);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      const color = getComputedStyle(canvas).color;
      const cx = w / 2;
      const cy = Math.min(365, h * 0.44);
      const drop = Math.max(150, cx * 0.31);
      lines = [];
      const step = 24;
      // Walls: uprights, then courses that open out toward the viewer.
      for (let x = step; x < cx; x += step) {
        const y = cy + (drop * x) / cx;
        lines.push([cx - x, 0, cx - x, y], [cx + x, 0, cx + x, y]);
      }
      for (let k = 1; k * step < cy + drop; k++) {
        const y = cy - k * step;
        const edge = cy + drop - k * step * 1.5;
        lines.push([cx, y, 0, edge], [cx, y, w, edge]);
      }
      // Floor.
      for (let k = 1; k <= 30; k++) {
        const f = k / 12;
        // One family runs parallel to each skirting line, starting from the other.
        lines.push([cx - cx * f, cy + drop * f, cx - cx * f + cx * 3, cy + drop * (f + 3)]);
        lines.push([cx + cx * f, cy + drop * f, cx + cx * f - cx * 3, cy + drop * (f + 3)]);
      }
      still = document.createElement("canvas");
      still.width = canvas.width;
      still.height = canvas.height;
      const s = still.getContext("2d")!;
      s.scale(dpr, dpr);
      s.strokeStyle = color;
      s.lineWidth = 1;
      s.setLineDash([1, 3]);
      s.globalAlpha = 0.17;
      s.beginPath();
      for (const [a, b, c, d] of lines) { s.moveTo(Math.round(a) + 0.5, b); s.lineTo(Math.round(c) + 0.5, d); }
      s.stroke();
      s.setLineDash([]);
      s.globalAlpha = 0.34;
      s.beginPath();
      s.moveTo(cx + 0.5, 0); s.lineTo(cx + 0.5, cy); s.lineTo(0, cy + drop); s.moveTo(cx + 0.5, cy); s.lineTo(w, cy + drop);
      s.stroke();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(still, 0, 0);
      ctx.fillStyle = color;
    };

    const spawn = () => ({ s: lines[(Math.random() * lines.length) | 0], t: 0, v: 0.004 + Math.random() * 0.006 });
    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (!still || scrollY > h) return;
      const dpr = canvas.width / w;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(still, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (sparks.length < 14 && Math.random() < 0.12) sparks.push(spawn());
      sparks = sparks.filter((p) => (p.t += p.v) < 1);
      for (const { s, t } of sparks) {
        for (let k = 0; k < 9; k++) {
          const u = t - k * 0.012;
          if (u < 0) break;
          ctx.globalAlpha = (1 - k / 9) * 0.75 * Math.sin(Math.PI * t);
          ctx.fillRect(s[0] + (s[2] - s[0]) * u - 1, s[1] + (s[3] - s[1]) * u - 1, 2, 2);
        }
      }
      ctx.globalAlpha = 1;
    };

    build();
    const ro = new ResizeObserver(build);
    ro.observe(canvas);
    // Redraw when the site colour changes.
    const mo = new MutationObserver(build);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "style"] });
    if (motionAllowed()) tick();
    return () => { cancelAnimationFrame(raf); ro.disconnect(); mo.disconnect(); };
  }, []);

  return <canvas ref={ref} className="k-room" aria-hidden />;
}
