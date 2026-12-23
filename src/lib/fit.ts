// Measurements in centimetres, and the ones worth asking about before cutting.
export type Fit = {
  size: string;
  chest: number | null; waist: number | null; hips: number | null;
  inseam: number | null; shoulder: number | null; height: number | null;
  notes: string;
};

export const FIT_FIELDS = [
  { key: "chest", label: "Chest", min: 70, max: 160 },
  { key: "waist", label: "Waist", min: 55, max: 160 },
  { key: "hips", label: "Hips", min: 70, max: 170 },
  { key: "inseam", label: "Inseam", min: 55, max: 100 },
  { key: "shoulder", label: "Shoulder", min: 34, max: 65 },
  { key: "height", label: "Height", min: 140, max: 215 },
] as const;

export function fitWarnings(fit: Fit, before: Fit | null): string[] {
  const out: string[] = [];
  for (const f of FIT_FIELDS) {
    const v = fit[f.key];
    if (v === null) continue;
    if (v < f.min || v > f.max) out.push(`${f.label} of ${v} cm is outside the usual ${f.min} to ${f.max}. Is it in inches?`);
    const was = before?.[f.key];
    if (was && Math.abs(v - was) / was > 0.12) out.push(`${f.label} moved from ${was} to ${v} cm since last time.`);
  }
  if (fit.chest && fit.waist && fit.waist > fit.chest * 1.25) out.push("Waist is much larger than chest. Check they are not swapped.");
  if (fit.height && fit.inseam && (fit.inseam / fit.height > 0.53 || fit.inseam / fit.height < 0.38)) out.push("Inseam does not match height.");
  if (fit.chest && fit.shoulder && fit.shoulder > fit.chest * 0.55) out.push("Shoulder does not match chest.");
  return out;
}
