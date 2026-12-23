import { useEffect, useId, useRef, useState } from "react";
import { normaliseHex, PALETTES, THEMES, useTheme } from "@/lib/theme/theme-context";

/** The colour controls on their own: house palettes, any colour, light or dark. */
export function ThemePanelBody() {
  const t = useTheme();
  const id = useId();
  const [hex, setHex] = useState(t.brand);
  useEffect(() => setHex(t.brand), [t.brand]);

  return (
    <div className="k-theme">
      <p className="k-mono k-dim">Site colour</p>
      <div className="k-theme-grid" role="group" aria-label="House colours">
        {THEMES.map((name) => (
          <button
            key={name}
            type="button"
            className="k-swatch"
            aria-pressed={t.theme === name}
            onClick={() => t.set({ theme: name })}
          >
            <i style={{ background: PALETTES[name].brand }} />
            <span>{PALETTES[name].label}</span>
          </button>
        ))}
      </div>
      <div className="k-theme-custom">
        <label htmlFor={`${id}-pick`} className="k-swatch-pick" style={{ background: hex }}>
          <span className="sr-only">Pick any colour</span>
          <input
            id={`${id}-pick`}
            type="color"
            value={(normaliseHex(hex) ?? t.brand).toLowerCase()}
            onChange={(e) => { setHex(e.target.value); t.set({ theme: "custom", custom: e.target.value }); }}
          />
        </label>
        <input
          aria-label="Colour code"
          className="k-hex"
          value={hex}
          spellCheck={false}
          maxLength={7}
          onChange={(e) => {
            setHex(e.target.value);
            const ok = e.target.value.replace("#", "").length === 6 ? normaliseHex(e.target.value) : null;
            if (ok) t.set({ theme: "custom", custom: ok });
          }}
          onBlur={() => setHex(t.brand)}
        />
        <div className="k-seg" role="group" aria-label="Light or dark">
          {(["light", "dark"] as const).map((m) => (
            <button key={m} type="button" aria-pressed={t.mode === m} onClick={() => t.set({ mode: m })}>
              {m === "light" ? "Light" : "Dark"}
            </button>
          ))}
        </div>
      </div>
      <button type="button" className="k-link" onClick={t.reset}>Use the house colour</button>
    </div>
  );
}

/** Button that opens the colour controls. */
export function ThemeSwitch({ className = "k-icon", up = false, label = false }: { className?: string; up?: boolean; label?: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      ref.current?.querySelector("button")?.focus();
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [open]);

  return (
    <div ref={ref} className="k-pop-host">
      <button type="button" className={className} aria-expanded={open} aria-label="Change the site colour" title="Change the site colour" onClick={() => setOpen((v) => !v)}>
        <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" aria-hidden>
          <circle cx="8" cy="8" r="6" /><path d="M8 2a6 6 0 0 1 0 12z" fill="currentColor" />
        </svg>
        {label && <><span>Colour</span><i className="k-chip-dot" /></>}
      </button>
      {open && <div className={`k-pop ${up ? "k-pop-up" : ""}`}><ThemePanelBody /></div>}
    </div>
  );
}
