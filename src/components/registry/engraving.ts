import QRCode from "qrcode";

/**
 * The line pattern on a passport or piece record, like the one on a bank note.
 * A passport's is drawn from its KORE ID. A piece's is drawn from its sealed
 * history, so one changed entry would draw a different pattern.
 */
export function engraving(seal: string, size = 600): string[] {
  const hex = /^[0-9a-f]{16,}$/i.test(seal) ? seal : "7f3a91c05be2d8467f3a91c05be2d846";
  const byte = (i: number) => parseInt(hex.substr((i * 2) % (hex.length - 1), 2), 16) / 255;
  const paths: string[] = [];
  const c = size / 2;
  for (let ring = 0; ring < 3; ring++) {
    const petals = 5 + Math.round(byte(ring) * 9);
    const inner = 3 + Math.round(byte(ring + 3) * 14);
    const base = size * (0.16 + ring * 0.12 + byte(ring + 6) * 0.03);
    const swing = size * (0.05 + byte(ring + 9) * 0.05);
    for (let line = 0; line < 9; line++) {
      const turn = (line / 9) * ((Math.PI * 2) / petals);
      let d = "";
      for (let k = 0; k <= 200; k++) {
        const a = (k / 200) * Math.PI * 2;
        const r = base + swing * Math.sin(petals * (a + turn)) + swing * 0.35 * Math.cos(inner * a - turn * 2);
        d += `${k ? "L" : "M"}${(c + r * Math.cos(a)).toFixed(1)} ${(c + r * Math.sin(a)).toFixed(1)}`;
      }
      paths.push(d + "Z");
    }
  }
  return paths;
}

/** Turns text, such as a KORE ID, into a seed for its own pattern. */
export function textSeal(text: string) {
  let a = 0x811c9dc5, out = "";
  for (let i = 0; i < 20; i++) {
    for (const ch of `${text}${i}`) a = Math.imul(a ^ ch.charCodeAt(0), 0x01000193) >>> 0;
    out += ((a >>> 11) & 255).toString(16).padStart(2, "0");
  }
  return out;
}

/** A QR code as one path in units of modules, for SVG and canvas alike. */
export function qrPath(value: string, level: "M" | "Q" = "M") {
  const { modules } = QRCode.create(value, { errorCorrectionLevel: level });
  let d = "";
  for (let y = 0; y < modules.size; y++) for (let x = 0; x < modules.size; x++) if (modules.get(y, x)) d += `M${x} ${y}h1v1h-1z`;
  return { size: modules.size, d };
}

/** The code as a grid of modules, for drawing it into a picture. */
export function qrGrid(value: string, level: "L" | "M" = "M") {
  const { modules } = QRCode.create(value, { errorCorrectionLevel: level });
  return { size: modules.size, on: (x: number, y: number) => Boolean(modules.get(y, x)) };
}

/** The two lines at the foot of a passport, as machines read them. */
export function codeLines(a: string, b: string) {
  const fill = (s: string) => (s.toUpperCase().replace(/[^A-Z0-9<]/g, "<") + "<".repeat(36)).slice(0, 36);
  return [fill(a), fill(b)];
}
