// KORE colour system.
//
// One brand colour drives the whole site. Everything else (gradients, the
// announcement bar, text on colour, tints) is derived from it, so changing the
// house colour is a one-line change:
//   1. For everyone: Admin > Pages > Theme (colour name or any hex).
//   2. In code: DEFAULT_THEME below, or add a palette to PALETTES.
//   3. For one visitor: the colour picker in the hero, header and footer.

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export const THEMES = ["kore", "signal", "maroon", "ink", "forest", "clay", "sky", "plum"] as const;
export type PresetName = (typeof THEMES)[number];
export type ThemeName = PresetName | "custom";
export type Mode = "light" | "dark";
export type Density = "comfortable" | "compact";
export type Typeface = "modern" | "classic";

/** brand: the field colour. signal: the small highlight that sits against it. */
export const PALETTES: Record<PresetName, { label: string; brand: string; signal: string }> = {
  kore:   { label: "KORE Blue",     brand: "#1230B4", signal: "#F6C945" },
  signal: { label: "Signal Yellow", brand: "#E3AC1B", signal: "#8FB4FF" },
  maroon: { label: "Maroon",        brand: "#741C2B", signal: "#FFB59E" },
  ink:    { label: "Ink",           brand: "#111111", signal: "#F6C945" },
  forest: { label: "Forest",        brand: "#0F4A38", signal: "#C9F27B" },
  clay:   { label: "Clay",          brand: "#B4431F", signal: "#FFD98A" },
  sky:    { label: "Sky",           brand: "#A9CBEF", signal: "#FFE27A" },
  plum:   { label: "Plum",          brand: "#43246B", signal: "#F3B0E0" },
};

export const DEFAULT_THEME: PresetName = "maroon";

export interface ThemeValues {
  theme: ThemeName;
  /** Hex used when theme is "custom". */
  custom: string;
  mode: Mode;
  grain: boolean;
  motion: boolean;
  fontScale: number;
  density: Density;
  typeface: Typeface;
}

interface ThemeState extends ThemeValues {
  /** The brand hex in use right now. */
  brand: string;
  set: (patch: Partial<ThemeValues>) => void;
  /** The house default, set in Admin. Visitors who picked their own keep it. */
  setSiteDefault: (patch: Partial<Pick<ThemeValues, "theme" | "custom" | "mode">>) => void;
  reset: () => void;
}

const KEY = "kore.theme.v3";
const SITE_KEY = "kore.theme.site";
const defaults: ThemeValues = {
  theme: DEFAULT_THEME,
  custom: "#741C2B",
  mode: "light",
  grain: false,
  motion: true,
  fontScale: 1,
  density: "comfortable",
  typeface: "modern",
};

// ---------------------------------------------------------------------------
// Colour maths. Kept dependency-free because BOOT_SCRIPT inlines it.
// ---------------------------------------------------------------------------

const HEX = /^#[0-9a-f]{6}$/i;

export function normaliseHex(input: string): string | null {
  let h = input.trim();
  if (!h.startsWith("#")) h = `#${h}`;
  if (/^#[0-9a-f]{3}$/i.test(h)) h = `#${h[1]}${h[1]}${h[2]}${h[2]}${h[3]}${h[3]}`;
  return HEX.test(h) ? h.toUpperCase() : null;
}

/** Every colour variable that follows from one brand hex. */
export function brandVars(brand: string, signal: string): Record<string, string> {
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const lum = (c: number[]) => {
    const [r, g, b] = c.map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a: number[], b: number[]) => {
    const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
    return (x + 0.05) / (y + 0.05);
  };
  const mix = (a: number[], b: number[], t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const css = (c: number[]) => `rgb(${c.join(" ")})`;
  const black = [0, 0, 0];
  const white = [255, 255, 255];
  const base = rgb(brand);
  const onLight = ratio(base, white) >= 4.5;
  // Walk toward black or white until the colour is readable as text.
  const readable = (against: number[], toward: number[]) => {
    let c = base;
    for (let t = 0; t <= 1 && ratio(c, against) < 4.6; t += 0.05) c = mix(base, toward, t);
    return c;
  };
  return {
    "--brand": brand,
    "--brand-lo": css(mix(base, black, onLight ? 0.14 : 0.06)),
    "--brand-foot": css(mix(base, black, onLight ? 0.2 : 0.1)),
    "--brand-deep": css(mix(base, black, onLight ? 0.55 : 0.82)),
    "--on-brand": onLight ? "#ffffff" : "#0b0b0c",
    "--on-brand-inverse": onLight ? "#000000" : "#ffffff",
    "--brand-text-light": css(readable(white, black)),
    "--brand-text-dark": css(readable([11, 11, 12], white)),
    "--signal": signal,
  };
}

function signalFor(v: ThemeValues): string {
  return v.theme === "custom" ? "#F6C945" : (PALETTES[v.theme] ?? PALETTES[DEFAULT_THEME]).signal;
}

export function brandOf(v: Pick<ThemeValues, "theme" | "custom">): string {
  if (v.theme === "custom") return normaliseHex(v.custom) ?? PALETTES[DEFAULT_THEME].brand;
  return (PALETTES[v.theme] ?? PALETTES[DEFAULT_THEME]).brand;
}

function applyToHtml(s: ThemeValues) {
  if (typeof document === "undefined") return;
  const html = document.documentElement;
  html.dataset.theme = s.theme;
  html.classList.toggle("dark", s.mode === "dark");
  html.classList.toggle("motion-reduced", !s.motion);
  html.classList.toggle("grain", s.grain);
  html.classList.remove("face-modern", "face-classic");
  html.classList.add(`face-${s.typeface}`);
  html.style.setProperty("--font-scale", String(s.fontScale));
  html.dataset.density = s.density;
  const vars = brandVars(brandOf(s), signalFor(s));
  for (const [k, v] of Object.entries(vars)) html.style.setProperty(k, v);
  // Kept so the next visit paints in the right colour before React loads.
  try { localStorage.setItem("kore.theme.vars", JSON.stringify({ vars, dark: s.mode === "dark" })); } catch { /* private mode */ }
}

/** Runs in <head>: restores the saved colours before the first paint. */
export const BOOT_SCRIPT = `try{var t=JSON.parse(localStorage.getItem("kore.theme.vars")||"null");if(t){var h=document.documentElement;for(var k in t.vars)h.style.setProperty(k,t.vars[k]);h.classList.toggle("dark",!!t.dark)}}catch(e){}`;

function sanitise(v: Partial<ThemeValues>): Partial<ThemeValues> {
  const out = { ...v };
  if (out.theme && out.theme !== "custom" && !THEMES.includes(out.theme as PresetName)) delete out.theme;
  if (out.custom && !normaliseHex(out.custom)) delete out.custom;
  return out;
}

function read(key: string): Partial<ThemeValues> | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? sanitise(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

const Ctx = createContext<ThemeState | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  // Only what the visitor changed is stored, so later house changes still reach them.
  const [own, setOwn] = useState<Partial<ThemeValues>>({});
  const [site, setSite] = useState<Partial<ThemeValues>>({});
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setSite(read(SITE_KEY) ?? {});
    setOwn(read(KEY) ?? {});
    setReady(true);
  }, []);

  const values = useMemo<ThemeValues>(() => ({ ...defaults, ...site, ...own }), [site, own]);

  useEffect(() => { if (ready) applyToHtml(values); }, [values, ready]);

  const set = useCallback((patch: Partial<ThemeValues>) => {
    setOwn((prev) => {
      const next = { ...prev, ...sanitise(patch) };
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode */ }
      return next;
    });
  }, []);

  const setSiteDefault = useCallback((patch: Partial<ThemeValues>) => {
    const next = sanitise(patch);
    setSite(next);
    try { localStorage.setItem(SITE_KEY, JSON.stringify(next)); } catch { /* private mode */ }
  }, []);

  const reset = useCallback(() => {
    setOwn({});
    try { localStorage.removeItem(KEY); } catch { /* private mode */ }
  }, []);

  const value = useMemo(
    () => ({ ...values, brand: brandOf(values), set, setSiteDefault, reset }),
    [values, set, setSiteDefault, reset],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useTheme() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
