import { engraving, qrGrid, textSeal } from "@/components/registry/engraving";
import { faceCrop } from "@/components/registry/face";
import { PRINT_D, PRINT_H, PRINT_W } from "@/components/registry/fingerprint";

// The KORE ID card, drawn once for the screen, the saved picture and print, so
// all three are the same. Bank-card proportions (85.6 x 54 mm), front and back.
// It carries details about the person only, never about what they have bought.

export const CARD_W = 1712;
export const CARD_H = 1080;

export type CardFace = {
  name: string; owner: string | null; username: string | null; avatar: string | null; koreId: string; age: number | null; sex: string | null;
  city: string | null; size: string | null; membership: string | null; since: string; cardVersion: number;
  /** The sign-in link in the faint code, or null until the card is switched on. */
  qr: string | null;
  /** Leaves the code off, for the picture shown before anyone has signed in. */
  veiled?: boolean;
  /** Nobody's card yet: the photo stays empty. */
  blank?: boolean;
  /** The fingerprint's link: proves the card and opens nothing. */
  proof: string | null;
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
  engrave(g, t, seed);
}

/** The fine lines worked into the card, drawn from its KORE ID. */
function engrave(g: Ctx, t: ReturnType<typeof theme>, seed: string) {
  g.save(); g.translate(260, -130); g.scale(2.1, 2.1); g.strokeStyle = t.on; g.globalAlpha = 0.13; g.lineWidth = 0.6;
  for (const d of engraving(seed)) g.stroke(new Path2D(d));
  g.restore();
}

/** Where the fingerprint sits on the front, so the screen can lay its link over it. */
const PRINT_TALL = 806, PRINT_WIDE = (PRINT_W * PRINT_TALL) / PRINT_H, PANEL = 1108;
export const PRINT_BOX = { left: (PANEL + (CARD_W - PANEL) / 2 - PRINT_WIDE / 2) / CARD_W, top: (CARD_H - PRINT_TALL) / 2 / CARD_H, width: PRINT_WIDE / CARD_W, height: PRINT_TALL / CARD_H };

/** The print alone. On a physical card a chip under it carries its link. */
function fingerprint(g: Ctx, t: ReturnType<typeof theme>) {
  g.save(); g.translate(PRINT_BOX.left * CARD_W, PRINT_BOX.top * CARD_H); g.scale(PRINT_TALL / PRINT_H, PRINT_TALL / PRINT_H);
  g.fillStyle = deep(t.brand, 7); g.fill(new Path2D(PRINT_D), "evenodd"); g.restore();
}

/**
 * The sign-in code, set into the card rather than laid on it: a veil for the
 * light squares, the card's own colour for the dark ones, no edge around it, and
 * the card's engraved lines running across the top. Faint to the eye, with just
 * enough between the two for a camera.
 */
function faintCode(g: Ctx, t: ReturnType<typeof theme>, x: number, y: number, side: number, qr: string | null, seed: string) {
  g.save();
  if (!qr) {
    g.fillStyle = t.on; g.globalAlpha = 0.6; g.textAlign = "center"; g.font = `28px ${t.sans}`;
    g.fillText("Set a PIN to", x + side / 2, y + side / 2); g.fillText("switch this on", x + side / 2, y + side / 2 + 36);
    g.restore(); return;
  }
  const code = qrGrid(qr, "L"), quiet = 3, n = code.size + quiet * 2, m = side / (code.size + 2);
  const x0 = x - (quiet - 1) * m, y0 = y - (quiet - 1) * m;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const cx = i - quiet, cy = j - quiet;
    const inside = cx >= 0 && cy >= 0 && cx < code.size && cy < code.size;
    const on = inside && code.on(cx, cy);
    // The margin dies away into the card, so the code has no border of its own.
    const out = Math.max(-cx, -cy, cx - code.size + 1, cy - code.size + 1, 0);
    g.fillStyle = on ? "#000" : "#fff";
    g.globalAlpha = on ? 0.2 : VEIL * [1, 0.75, 0.38, 0.12][out];
    g.fillRect(x0 + i * m, y0 + j * m, m + 0.3, m + 0.3);
  }
  g.beginPath(); g.rect(x0, y0, n * m, n * m); g.clip();
  engrave(g, t, seed);
  g.restore();
}

const VEIL = 0.44;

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
  if (!drawn && !c.blank) { g.fillStyle = t.on; text(g, c.name.replace(/^@/, "").charAt(0).toUpperCase(), x + w / 2, y + h / 2 + 62, `180px ${t.serif}`, { align: "center" }); }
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
    ["AGE", c.blank ? "00" : c.age === null ? "—" : String(c.age)], ["SEX", c.sex ?? "—"], ["SIZE", c.size ?? "—"],
    ["CITY", c.city ?? "—"], ["MEMBERSHIP", c.membership ?? "Member"], ["MEMBER SINCE", c.since],
  ];
  cells.forEach(([k, v], i) => {
    const cx = x + (i % 3) * 210, cy = 414 + Math.floor(i / 3) * 108;
    text(g, k, cx, cy, `19px ${t.mono}`, { alpha: 0.7, space: 2 });
    text(g, v, cx, cy + 44, `36px ${t.sans}`, { max: 190 });
  });

  text(g, "KORE ID", 76, 916, `22px ${t.mono}`, { alpha: 0.7, space: 4 });
  text(g, c.koreId, 76, 988, `58px ${t.mono}`, { max: 530, space: 1 });
  // Level with the KORE ID: both stand on the same line.
  if (!c.veiled) faintCode(g, t, split - 330, 728, 264, c.qr, seed);

  fingerprint(g, t);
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

  text(g, `This card belongs to ${c.owner ?? "XXXXX XXXXX"}.`, 84, 676, `40px ${t.serif}`, { max: 900 });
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
