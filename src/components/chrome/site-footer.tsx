import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { usePageText } from "@/lib/cms/page-content";
import { whatsappUrl } from "@/lib/whatsapp";
import { PALETTES, THEMES, useTheme } from "@/lib/theme/theme-context";
import { Plus } from "@/components/house/icons";
import { ThemeSwitch } from "./theme-switch";

type L = { label: string; to: string; params?: Record<string, string> };

const COLUMNS: { title: string; links: L[] }[] = [
  {
    title: "Collections",
    links: [
      { label: "FORMME", to: "/collection/$slug", params: { slug: "forme" } },
      { label: "Origin", to: "/collection/$slug", params: { slug: "origin" } },
      { label: "Ligne", to: "/collection/$slug", params: { slug: "ligne" } },
      { label: "Ombre", to: "/collection/$slug", params: { slug: "ombre" } },
      { label: "Inventory", to: "/inventory" },
    ],
  },
  {
    title: "The house",
    links: [
      { label: "Manifesto", to: "/manifesto" },
      { label: "The system", to: "/system" },
      { label: "Atelier", to: "/atelier" },
      { label: "Journal", to: "/journal" },
      { label: "Contact", to: "/contact" },
    ],
  },
  {
    title: "Members",
    links: [
      { label: "Membership", to: "/membership" },
      { label: "My space", to: "/dashboard" },
      { label: "Bag", to: "/cart" },
      { label: "Sign in", to: "/login" },
    ],
  },
];

export function SiteFooter() {
  const line = usePageText("footer", "line", "Imagine a wardrobe with nothing spare");
  const legal = usePageText("footer", "copy.legal", `© ${new Date().getFullYear()} KORE. WARDROBE DESIGN SYSTEMS`);
  const navigate = useNavigate();
  const theme = useTheme();
  const [ask, setAsk] = useState("");
  const [name, setName] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  // A browser may restore typed text without firing change; keep the hint honest.
  useEffect(() => setAsk(""), []);

  return (
    <footer className="k-footer" data-tone="brand">
      <i className="k-rail k-rail-l" aria-hidden /><i className="k-rail k-rail-r" aria-hidden />
      <div className="k-wrap">
        <form
          className="k-footer-ask"
          role="search"
          onSubmit={(e) => { e.preventDefault(); if (ask.trim()) navigate({ to: "/", search: { q: ask.trim() }, hash: "ask" }); }}
        >
          <label className="k-footer-line" data-typed={ask ? "" : undefined}>
            <span className="sr-only">Search KORE</span>
            {!ask && <span aria-hidden className="k-ghost">{line}<i className="k-caret" /></span>}
            <input value={ask} onChange={(e) => setAsk(e.target.value)} maxLength={80} enterKeyHint="search" />
          </label>
          <p className="k-mono-13" data-on={ask ? "" : undefined}>Press Enter to search</p>
        </form>

        <div className="k-footer-cols">
          {COLUMNS.map((c) => (
            <section key={c.title} data-open={open === c.title || undefined}>
              <h2 className="k-mono">
                <span className="k-only-d">[{c.title}]</span>
                <button type="button" className="k-only-m" aria-expanded={open === c.title} onClick={() => setOpen(open === c.title ? null : c.title)}>
                  [{c.title}]<Plus />
                </button>
              </h2>
              <ul>
                {c.links.map((l) => <li key={l.label}><Link to={l.to as any} params={l.params as any}>{l.label}</Link></li>)}
              </ul>
            </section>
          ))}
          <form
            className="k-footer-join"
            onSubmit={(e) => {
              e.preventDefault();
              window.open(whatsappUrl(`Hi KORE, I'm ${name.trim()}. Please tell me when the next release opens.`), "_blank", "noopener");
            }}
          >
            <label className="k-mono" htmlFor="k-join">[Hear about releases on WhatsApp]</label>
            <div>
              <input id="k-join" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" autoComplete="given-name" required maxLength={60} />
              <button type="submit" className="k-btn k-btn-s k-btn-solid">Message us</button>
            </div>
          </form>
        </div>

        <div className="k-footer-marks" role="group" aria-label="Site colour">
          {THEMES.map((t) => (
            <button key={t} type="button" title={PALETTES[t].label} aria-label={PALETTES[t].label} aria-pressed={theme.theme === t} onClick={() => theme.set({ theme: t })}>
              <i style={{ background: PALETTES[t].brand }} />
            </button>
          ))}
          <ThemeSwitch up className="k-footer-mix" />
        </div>

        <div className="k-footer-end k-mono">
          <span>{legal}</span>
          <nav aria-label="Footer">
            <Link to="/manifesto">Manifesto</Link>
            <Link to="/contact">Contact</Link>
          </nav>
          <a href={whatsappUrl()} target="_blank" rel="noreferrer" aria-label="KORE on WhatsApp" className="k-footer-wa">
            <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20" aria-hidden>
              <path d="M20.52 3.48A11.94 11.94 0 0 0 12.04 0C5.49 0 .15 5.34.15 11.89c0 2.1.55 4.14 1.6 5.94L0 24l6.34-1.66a11.86 11.86 0 0 0 5.7 1.45h.01c6.55 0 11.89-5.34 11.89-11.89 0-3.18-1.24-6.16-3.42-8.42ZM12.04 21.7h-.01a9.83 9.83 0 0 1-5.01-1.37l-.36-.21-3.76.99 1-3.66-.23-.38a9.81 9.81 0 0 1-1.5-5.18c0-5.43 4.42-9.85 9.85-9.85 2.63 0 5.1 1.02 6.96 2.88a9.78 9.78 0 0 1 2.88 6.97c0 5.43-4.41 9.81-9.82 9.81Zm5.39-7.34c-.3-.15-1.76-.87-2.04-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.95 1.17-.17.2-.35.22-.65.07-.3-.15-1.27-.47-2.42-1.5-.9-.8-1.5-1.79-1.67-2.09-.17-.3-.02-.46.13-.6.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51l-.57-.01c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.49 0 1.47 1.07 2.89 1.22 3.09.15.2 2.1 3.21 5.09 4.5.71.31 1.27.49 1.7.63.71.23 1.36.2 1.87.12.57-.08 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35Z" />
            </svg>
          </a>
        </div>
      </div>
    </footer>
  );
}
