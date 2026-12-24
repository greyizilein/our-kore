import { codeLines, engraving, qrGrid, textSeal } from "@/components/registry/engraving";
import { faceCrop } from "@/components/registry/face";
import { PRINT_D, PRINT_H, PRINT_W } from "@/components/registry/fingerprint";

// The KORE ID card, drawn once for the screen, the saved picture and print, so
// all three are the same. Bank-card proportions (85.6 x 54 mm), front and back.
// It carries details about the person only, never about what they have bought.

export const CARD_W = 1712;
export const CARD_H = 1080;

export type CardFace = {
  name: string; username: string | null; avatar: string | null; koreId: string; age: number | null; sex: string | null;
  city: string | null; size: string | null; membership: string | null; since: string; cardVersion: number;
  /** The sign-in link for the QR, or null until the card is switched on. */
  qr: string | null;
  vars?: Record<string, string>; host: string;
};

type Ctx = CanvasRenderingContext2D;
const LIGHT = "#f5f5f5", INK = "#141414";

function theme(vars?: Record<string, string>) {
  const css = getComputedStyle(document.documentElement);
  const v = (n: string, or: string) => (vars?.[n] ?? css.getPropertyValue(n)).trim() || or;
  return {
    brand: v("--brand", "#741C2B"), lo: v("--brand-lo", "#64182a"), on: v("--on-brand", "#ffffff"),
    serif: v("--font-display", "Georgia, serif"), mono: v("--font-mono", "monospace"), sans: v("--font-sans", "Inter, sans-serif"),
  };
}

/** The colour, darkened until a camera can read it against the light panel. */
function deep(colour: string, contrast: number) {
  const probe = document.createElement("canvas").getContext("2d")!;
  probe.fillStyle = colour; probe.fillRect(0, 0, 1, 1);
  let [r, g, b] = probe.getImageData(0, 0, 1, 1).data;
  const lum = () => [r, g, b].map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  while ((0.963) / (lum() + 0.05) < contrast) { r *= 0.95; g *= 0.95; b *= 0.95; }
  return `rgb(${Math.round(r)} ${Math.round(g)} ${Math.round(b)})`;
}

function text(g: Ctx, value: string, x: number, y: number, font: string, o: { max?: number; alpha?: number; align?: CanvasTextAlign; space?: number } = {}) {
  g.save();
  g.font = font; g.globalAlpha = o.alpha ?? 1; g.textAlign = o.align ?? "left";
  if (o.space) g.letterSpacing = `${o.space}px`;
  g.fillText(value, x, y, o.max);
  g.restore();
}

function base(g: Ctx, t: ReturnType<typeof theme>, seed: string) {
  g.beginPath(); g.roundRect(0, 0, CARD_W, CARD_H, 64); g.clip();
  const bg = g.createLinearGradient(0, 0, 0, CARD_H);
  bg.addColorStop(0, t.brand); bg.addColorStop(1, t.lo);
  g.fillStyle = bg; g.fillRect(0, 0, CARD_W, CARD_H);
  g.save(); g.translate(260, -130); g.scale(2.1, 2.1); g.strokeStyle = t.on; g.globalAlpha = 0.13; g.lineWidth = 0.6;
  for (const d of engraving(seed)) g.stroke(new Path2D(d));
  g.restore();
}

/** The two machine-readable lines at the foot, as on a passport. */
function foot(g: Ctx, t: ReturnType<typeof theme>, c: CardFace, width: number) {
  const [l1, l2] = codeLines(`P<KORE<${c.username ?? c.name.replace(/^@/, "")}`, `${c.koreId}<${c.since.slice(-4)}`);
  g.fillStyle = t.on;
  [l1, l2].forEach((line, i) => text(g, line, 76, 964 + i * 50, `32px ${t.mono}`, { alpha: 0.9, space: 2, max: width }));
}

/**
 * The sign-in code woven into the fingerprint: a dot at the middle of each module
 * carries the code, and the ridges show through everywhere else. A camera reads
 * the dots; the eye reads the print. The corner squares are what a camera looks
 * for first, so those stay solid.
 */
function fingerprint(g: Ctx, t: ReturnType<typeof theme>, cx: number, cy: number, qr: string | null) {
  const k = 806 / PRINT_H, ridge = deep(t.brand, 7), ink = deep(t.lo, 9.5);
  g.save(); g.translate(cx - (PRINT_W * k) / 2, cy - (PRINT_H * k) / 2); g.scale(k, k); g.fillStyle = ridge; g.fill(new Path2D(PRINT_D), "evenodd"); g.restore();
  if (!qr) {
    g.fillStyle = "#fff"; g.beginPath(); g.roundRect(cx - 170, cy - 80, 340, 160, 22); g.fill();
    g.fillStyle = INK;
    text(g, "Set a PIN to", cx, cy - 12, `34px ${t.serif}`, { align: "center" });
    text(g, "switch this on", cx, cy + 34, `34px ${t.serif}`, { align: "center" });
    return;
  }
  const code = qrGrid(qr), n = code.size;
  const m = 500 / n, x0 = cx - 250, y0 = cy - 250;
  const corner = (x: number, y: number) => (x < 8 && y < 8) || (x >= n - 8 && y < 8) || (x < 8 && y >= n - 8);
  // The smaller squares that help a camera correct for tilt.
  const marks = n >= 45 ? [6, (n - 1) / 2, n - 7] : [6, n - 7];
  const aligners = marks.flatMap((x) => marks.map((y) => [x, y])).filter(([x, y]) => !corner(x, y));
  const square = (x: number, y: number, side: number, radius: number, fill: string) => {
    g.fillStyle = fill; g.beginPath(); g.roundRect(x0 + x * m, y0 + y * m, side * m, side * m, radius * m); g.fill();
  };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (corner(x, y) || aligners.some(([ax, ay]) => Math.abs(x - ax) <= 2 && Math.abs(y - ay) <= 2)) continue;
    g.fillStyle = code.on(x, y) ? ink : LIGHT;
    g.beginPath(); g.arc(x0 + (x + 0.5) * m, y0 + (y + 0.5) * m, m * 0.34, 0, Math.PI * 2); g.fill();
  }
  for (const [x, y] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
    square(x - 1, y - 1, 9, 2, LIGHT); square(x, y, 7, 1.6, ink); square(x + 1, y + 1, 5, 1, LIGHT); square(x + 2, y + 2, 3, 0.7, ink);
  }
  for (const [x, y] of aligners) { square(x - 2, y - 2, 5, 1, ink); square(x - 1, y - 1, 3, 0.6, LIGHT); square(x, y, 1, 0.3, ink); }
}

async function portrait(g: Ctx, t: ReturnType<typeof theme>, c: CardFace, x: number, y: number, w: number, h: number) {
  g.save(); g.beginPath(); g.roundRect(x, y, w, h, 22); g.clip();
  g.fillStyle = "rgb(0 0 0 / .28)"; g.fillRect(x, y, w, h);
  let drawn = false;
  if (c.avatar) {
    try {
      const img = await createImageBitmap(await (await fetch(c.avatar)).blob());
      const face = await faceCrop(img, w / h);
      if (face) { g.drawImage(img, face.x, face.y, face.w, face.h, x, y, w, h); drawn = true; }
      else g.canvas.dataset.noFace = "1";
    } catch { g.canvas.dataset.noFace = "1"; /* the initial stands in */ }
  }
  if (!drawn) { g.fillStyle = t.on; text(g, c.name.replace(/^@/, "").charAt(0).toUpperCase(), x + w / 2, y + h / 2 + 62, `180px ${t.serif}`, { align: "center" }); }
  g.restore();
}

async function front(g: Ctx, t: ReturnType<typeof theme>, c: CardFace) {
  const seed = textSeal(c.koreId), split = 1108;
  base(g, t, seed);
  g.fillStyle = LIGHT; g.fillRect(split, 0, CARD_W - split, CARD_H);
  g.fillStyle = t.on;
  text(g, "KORE", 76, 150, `92px ${t.serif}`, { space: 6 });
  text(g, "Passport", split - 60, 138, `32px ${t.mono}`, { align: "right" });
  await portrait(g, t, c, 76, 206, 316, 396);

  g.fillStyle = t.on;
  const x = 440, room = split - x - 50;
  let px = 66;
  do { g.font = `${px}px ${t.serif}`; px -= 3; } while (g.measureText(c.name).width > room && px > 40);
  text(g, c.name, x, 266, `${px + 3}px ${t.serif}`, { max: room });
  if (c.username) text(g, `@${c.username}`, x, 318, `34px ${t.sans}`, { alpha: 0.85, max: room });

  const cells: [string, string][] = [
    ["AGE", c.age === null ? "—" : String(c.age)], ["SEX", c.sex ?? "—"],
    ["SIZE", c.size ?? "—"], ["CITY", c.city ?? "—"],
    ["MEMBERSHIP", c.membership ?? "Member"], ["MEMBER SINCE", c.since],
  ];
  cells.forEach(([k, v], i) => {
    const cx = x + (i % 2) * 300, cy = 398 + Math.floor(i / 2) * 94;
    text(g, k, cx, cy, `21px ${t.mono}`, { alpha: 0.7, space: 3 });
    text(g, v, cx, cy + 44, `38px ${t.sans}`, { max: 280 });
  });

  text(g, "KORE ID", 76, 776, `22px ${t.mono}`, { alpha: 0.7, space: 4 });
  text(g, c.koreId, 76, 858, `72px ${t.mono}`, { max: split - 140, space: 2 });
  foot(g, t, c, split - 150);

  const mid = split + (CARD_W - split) / 2;
  fingerprint(g, t, mid, 478, c.qr);
  g.fillStyle = INK;
  text(g, "Scan to access", mid, 962, `30px ${t.sans}`, { align: "center" });
  text(g, "your private KORE space", mid, 1002, `30px ${t.sans}`, { align: "center" });
}

async function back(g: Ctx, t: ReturnType<typeof theme>, c: CardFace) {
  const seed = textSeal(c.koreId);
  base(g, t, seed);
  g.fillStyle = "#101010"; g.fillRect(0, 92, CARD_W, 170);

  // Where the owner signs a printed card.
  g.fillStyle = LIGHT; g.beginPath(); g.roundRect(84, 342, 900, 176, 12); g.fill();
  g.save(); g.beginPath(); g.roundRect(84, 342, 900, 176, 12); g.clip(); g.strokeStyle = t.brand; g.globalAlpha = 0.14; g.lineWidth = 2;
  for (let y = 350; y < 520; y += 16) { g.beginPath(); for (let x = 84; x <= 984; x += 8) g.lineTo(x, y + 6 * Math.sin(x / 34 + y)); g.stroke(); }
  g.restore();
  g.fillStyle = t.on;
  text(g, "SIGNATURE", 84, 564, `22px ${t.mono}`, { alpha: 0.75, space: 5 });

  text(g, "This card belongs to one person only.", 84, 676, `40px ${t.serif}`);
  text(g, "It is not a government ID. If you find it, please message KORE.", 84, 746, `30px ${t.sans}`, { alpha: 0.85 });

  const bars = document.createElement("canvas");
  const { default: JsBarcode } = await import("jsbarcode");
  JsBarcode(bars, c.koreId, { format: "CODE128", displayValue: false, margin: 14, height: 110, width: 3, background: "#ffffff", lineColor: "#000000" });
  g.drawImage(bars, 84, 836, 640, 130);

  g.fillStyle = t.on;
  const right = CARD_W - 84;
  const rows: [string, string][] = [["KORE ID", c.koreId], ["ISSUED", c.since], ["CARD", String(c.cardVersion).padStart(2, "0")], ["ONLINE", c.host]];
  rows.forEach(([k, v], i) => {
    text(g, k, right, 372 + i * 118, `22px ${t.mono}`, { align: "right", alpha: 0.7, space: 4 });
    text(g, v, right, 420 + i * 118, `40px ${i === 0 ? t.mono : t.sans}`, { align: "right", max: 620 });
  });
  text(g, "KORE", right, 950, `84px ${t.serif}`, { align: "right", space: 6 });
}

export async function drawCard(side: "front" | "back", c: CardFace): Promise<HTMLCanvasElement> {
  await document.fonts.ready;
  const canvas = document.createElement("canvas");
  canvas.width = CARD_W; canvas.height = CARD_H;
  const g = canvas.getContext("2d")!;
  await (side === "front" ? front : back)(g, theme(c.vars), c);
  return canvas;
}
