import { codeLines, engraving, qrPath, textSeal } from "@/components/registry/engraving";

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

/** A fingerprint with the sign-in code held in the middle of it. */
function fingerprint(g: Ctx, t: ReturnType<typeof theme>, cx: number, cy: number, qr: string | null, seed: string) {
  const code = qr ? qrPath(qr) : null;
  const size = 348, quiet = code ? (size / code.size) * 3 : 24, plate = size + quiet * 2, half = plate / 2;
  const byte = (i: number) => parseInt(seed.substr((i * 2) % (seed.length - 1), 2), 16) / 255;
  g.save();
  const outside = new Path2D();
  outside.rect(0, 0, CARD_W, CARD_H);
  outside.roundRect(cx - half - 6, cy - half - 6, plate + 12, plate + 12, 26);
  g.clip(outside, "evenodd");
  g.strokeStyle = t.brand; g.lineCap = "round"; g.lineWidth = 8.5;
  for (let i = 0; i < 9; i++) {
    const rx = 118 + i * 20.5, ry = 150 + i * 29, n = 2.5 - i * 0.05;
    const gap = byte(i) * Math.PI * 2, gap2 = gap + 2.1 + byte(i + 9) * 2;
    let drawing = false;
    g.beginPath();
    for (let k = 0; k <= 360; k++) {
      const a = (k / 360) * Math.PI * 2;
      // The outer ridges open at the foot, as a print does.
      const open = i > 3 && Math.abs(a - Math.PI / 2) < 0.16 + (i - 4) * 0.05;
      const broken = Math.abs(a - gap) < 0.09 || Math.abs(a - (gap2 % (Math.PI * 2))) < 0.07;
      if (open || broken) { drawing = false; continue; }
      const c = Math.cos(a), s = Math.sin(a), ripple = 1 + 0.018 * Math.sin(3 * a + i);
      const x = cx + rx * ripple * Math.sign(c) * Math.abs(c) ** (2 / n);
      const y = cy + ry * ripple * Math.sign(s) * Math.abs(s) ** (2 / n);
      if (drawing) g.lineTo(x, y); else g.moveTo(x, y);
      drawing = true;
    }
    g.stroke();
  }
  g.restore();
  g.fillStyle = "#fff"; g.beginPath(); g.roundRect(cx - half, cy - half, plate, plate, 22); g.fill();
  if (code) {
    g.save(); g.translate(cx - size / 2, cy - size / 2); g.scale(size / code.size, size / code.size); g.fillStyle = "#000"; g.fill(new Path2D(code.d)); g.restore();
  } else {
    g.fillStyle = INK;
    text(g, "Set a PIN to", cx, cy - 12, `34px ${t.serif}`, { align: "center" });
    text(g, "switch this on", cx, cy + 34, `34px ${t.serif}`, { align: "center" });
  }
}

async function portrait(g: Ctx, t: ReturnType<typeof theme>, c: CardFace, x: number, y: number, w: number, h: number) {
  g.save(); g.beginPath(); g.roundRect(x, y, w, h, 22); g.clip();
  g.fillStyle = "rgb(0 0 0 / .28)"; g.fillRect(x, y, w, h);
  let drawn = false;
  if (c.avatar) {
    try {
      const img = await createImageBitmap(await (await fetch(c.avatar)).blob());
      const k = Math.max(w / img.width, h / img.height);
      g.drawImage(img, x + (w - img.width * k) / 2, y + Math.min(0, (h - img.height * k) / 2), img.width * k, img.height * k);
      drawn = true;
    } catch { /* the initial stands in */ }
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
  fingerprint(g, t, mid, 500, c.qr, seed);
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
