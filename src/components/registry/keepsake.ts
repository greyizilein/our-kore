import { engraving, qrPath } from "@/components/registry/engraving";

type Card = {
  kicker: string; big: string; small?: string; lines: [string, string][]; foot: string[]; qr?: string; list?: [string, string][]; seal: string; avatar?: string | null; round?: boolean; fileName: string; vars?: Record<string, string>;
};

/** Saves a passport or card as a picture on the phone. */
export async function savePicture(card: Card) {
  await document.fonts.ready;
  const css = getComputedStyle(document.documentElement);
  const v = (n: string, or: string) => (card.vars?.[n] ?? css.getPropertyValue(n)).trim() || or;
  const W = 1080, H = 1500, P = 72;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  const serif = v("--font-display", "Georgia, serif"), mono = v("--font-mono", "monospace");
  const ink = v("--on-brand", "#fff");
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, v("--brand", "#5a1220")); bg.addColorStop(1, v("--brand-lo", "#3d0b15"));
  g.fillStyle = bg; g.fillRect(0, 0, W, H);

  g.save(); g.translate(W - 860, 40); g.scale(1.6, 1.6); g.strokeStyle = ink; g.globalAlpha = 0.16; g.lineWidth = 0.7;
  for (const d of engraving(card.seal)) g.stroke(new Path2D(d));
  g.restore();

  g.fillStyle = ink; g.textBaseline = "alphabetic";
  g.font = `44px ${serif}`; g.fillText("KORE", P, P + 40);
  g.font = `24px ${mono}`; g.textAlign = "right"; g.fillText(card.kicker.toUpperCase(), W - P, P + 36); g.textAlign = "left";

  let y = 330;
  if (card.avatar) {
    try {
      const img = await createImageBitmap(await (await fetch(card.avatar)).blob());
      const s = Math.min(img.width, img.height);
      g.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, P, 170, 210, 210);
      y = 520;
    } catch { /* the picture is optional */ }
  }
  let px = 150;
  do { g.font = `${px}px ${serif}`; px -= 6; } while (g.measureText(card.big).width > W - P * 2 && px > 40);
  g.fillText(card.big, P, y);
  if (card.small) { g.font = `36px ${serif}`; g.fillText(card.small, P, y + 64); }

  y += 150;
  for (const [k, val] of card.lines) {
    g.globalAlpha = 0.7; g.font = `22px ${mono}`; g.fillText(k.toUpperCase(), P, y);
    g.globalAlpha = 1; g.font = `34px ${serif}`; g.fillText(val, P, y + 44, 520); y += 98;
  }
  // An owner's passport lists their pieces where a card has its code.
  const list = card.list ?? [], room = Math.min(list.length, 9), more = list.length - room;
  y += 10;
  for (const [no, name] of list.slice(0, room)) {
    g.globalAlpha = 0.3; g.fillRect(P, y - 42, W - P * 2, 1); g.globalAlpha = 1;
    g.font = `32px ${mono}`; g.fillText(no, P, y); g.font = `34px ${serif}`; g.fillText(name, P + 260, y, W - P * 2 - 260); y += 62;
  }
  if (more > 0) { g.font = `28px ${serif}`; g.fillText(`and ${more} more`, P, y); }

  if (card.qr) {
  const qr = qrPath(card.qr), S = 330, x0 = W - P - S, y0 = H - 230 - S;
  g.fillStyle = "#fff";
  if (card.round) { g.beginPath(); g.arc(x0 + S / 2, y0 + S / 2, S / 2 + 44, 0, 7); g.fill(); } else g.fillRect(x0, y0, S, S);
  const inner = card.round ? S * 0.78 : S * 0.86, k = inner / qr.size;
  g.save(); g.translate(x0 + (S - inner) / 2, y0 + (S - inner) / 2); g.scale(k, k); g.fillStyle = "#000"; g.fill(new Path2D(qr.d)); g.restore();
  }

  g.fillStyle = ink; g.font = `38px ${mono}`;
  card.foot.forEach((t, i) => g.fillText(t, P, H - 110 + i * 50, W - P * 2));

  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
  if (!blob) throw new Error("The picture could not be made.");
  saveBlob(blob, `${card.fileName}.png`);
}

export function saveBlob(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
