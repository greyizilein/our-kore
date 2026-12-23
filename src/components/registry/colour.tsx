import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { problem } from "@/components/registry/parts";
import { brandVars, PALETTES, THEMES, type PresetName } from "@/lib/theme/theme-context";
import { setPassportColour } from "@/lib/members.functions";

/** The owner's colour as CSS variables, or nothing: then it follows the site. */
export function cover(colour: string | null | undefined): Record<string, string> | undefined {
  const p = THEMES.includes(colour as PresetName) ? PALETTES[colour as PresetName] : null;
  return p ? brandVars(p.brand, p.signal) : undefined;
}

/** Owners pick one of the site's colours for their passport and card. */
export function ColourPicker({ token, value, onChange }: { token: string; value: string | null; onChange: (colour: string | null) => void }) {
  const save = useServerFn(setPassportColour);
  const [err, setErr] = useState<string | null>(null);
  const pick = (colour: string | null) => {
    if (colour === value) return;
    onChange(colour);
    setErr(null);
    save({ data: { token, colour } }).catch((e) => { onChange(value); setErr(problem(e)); });
  };
  return (
    <div className="colours no-print">
      <div role="group" aria-label="Passport colour">
        {THEMES.map((t) => <button key={t} type="button" aria-pressed={value === t} aria-label={PALETTES[t].label} title={PALETTES[t].label} style={{ background: PALETTES[t].brand }} onClick={() => pick(t)} />)}
      </div>
      <p className="soft">{value ? <>{PALETTES[value as PresetName]?.label}. <button type="button" className="link" onClick={() => pick(null)}>Match the site instead</button></> : "Matches the site. Pick a colour to make it yours."}</p>
      {err && <p role="alert" className="err">{err}</p>}
    </div>
  );
}
