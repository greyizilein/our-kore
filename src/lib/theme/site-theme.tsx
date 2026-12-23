import { useEffect } from "react";
import { usePageContentReady, usePageText } from "@/lib/cms/page-content";
import { normaliseHex, THEMES, useTheme, type PresetName } from "./theme-context";

/** Applies the house colour set in Admin > Pages > Theme. Renders nothing. */
export function SiteTheme() {
  const color = usePageText("theme", "color", "").trim();
  const mode = usePageText("theme", "mode", "").trim().toLowerCase();
  const ready = usePageContentReady();
  const { setSiteDefault } = useTheme();

  useEffect(() => {
    if (!ready) return;
    const name = color.toLowerCase();
    const hex = normaliseHex(color);
    setSiteDefault({
      ...(THEMES.includes(name as PresetName) ? { theme: name as PresetName } : hex ? { theme: "custom" as const, custom: hex } : {}),
      ...(mode === "dark" || mode === "light" ? { mode } : {}),
    });
  }, [ready, color, mode, setSiteDefault]);

  return null;
}
