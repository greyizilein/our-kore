import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth/auth-context";
import { useCartCount } from "@/lib/cart-store";
import { DEFAULT_COLLECTIONS } from "@/lib/collections";
import { usePageText } from "@/lib/cms/page-content";
import { whatsappUrl } from "@/lib/whatsapp";
import { Arrow, Logo } from "@/components/house/bits";
import { ThemePanelBody, ThemeSwitch } from "./theme-switch";

type Item = { label: string; note: string; to: string; params?: Record<string, string> };

const STATUS_NOTE = { showing: "Now showing", next: "Next chapter", atelier: "In the atelier", archived: "Archive" } as const;

const MENUS: { label: string; items: Item[] }[] = [
  {
    label: "Collections",
    items: [
      ...DEFAULT_COLLECTIONS.map((c) => ({ label: c.name, note: STATUS_NOTE[c.status], to: "/collection/$slug", params: { slug: c.slug } })),
      { label: "All collections", note: "The full gallery", to: "/collection" },
    ],
  },
  {
    label: "The house",
    items: [
      { label: "Manifesto", note: "Five principles", to: "/manifesto" },
      { label: "The system", note: "How the pieces work together", to: "/system" },
      { label: "Atelier", note: "Where KORE is made", to: "/atelier" },
      { label: "Contact", note: "Reach a person", to: "/contact" },
    ],
  },
  {
    label: "Members",
    items: [
      { label: "Membership", note: "The KORE circles", to: "/membership" },
      { label: "My space", note: "Pieces, orders, measurements", to: "/dashboard" },
      { label: "Bag", note: "What you have chosen", to: "/cart" },
    ],
  },
];

const LINKS = [
  { label: "Journal", to: "/journal" },
  { label: "Inventory", to: "/inventory" },
] as const;

function Chevron() {
  return <svg viewBox="0 0 14 14" width="14" height="14" fill="none" stroke="currentColor" aria-hidden className="k-chev"><path d="m3 5 4 4 4-4" /></svg>;
}

export function Announcement() {
  const text = usePageText("home", "bar.text", "FORMME I, the first KORE collection:");
  const cta = usePageText("home", "bar.cta", "See the release");
  const [shut, setShut] = useState(false);
  useEffect(() => { try { setShut(sessionStorage.getItem("kore.bar") === "shut"); } catch { /* private mode */ } }, []);
  if (shut) return null;
  return (
    <div className="k-bar k-mono">
      <Link to="/product/$slug" params={{ slug: "formme-i-full-set" }}>
        <span>{text}</span> <b>{cta}</b>
      </Link>
      <button
        type="button"
        aria-label="Close announcement"
        onClick={() => { setShut(true); try { sessionStorage.setItem("kore.bar", "shut"); } catch { /* private mode */ } }}
      >
        <svg viewBox="0 0 16 16" width="16" height="16" stroke="currentColor" aria-hidden><path d="m3 3 10 10M13 3 3 13" /></svg>
      </button>
    </div>
  );
}

/** The header takes the colour of whichever section is beneath it. */
function useTone(path: string) {
  const [tone, setTone] = useState<{ tone: string; top: boolean }>({ tone: "paper", top: true });
  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      let tone = "paper";
      let top = false;
      for (const s of document.querySelectorAll<HTMLElement>("[data-tone]")) {
        const r = s.getBoundingClientRect();
        if (r.top <= 62 && r.bottom > 30) { tone = s.dataset.tone!; top = s.hasAttribute("data-first") && r.top > -60; }
      }
      setTone((p) => (p.tone === tone && p.top === top ? p : { tone, top }));
    };
    const ask = () => { if (!raf) raf = requestAnimationFrame(read); };
    read();
    const late = setTimeout(read, 300);
    addEventListener("scroll", ask, { passive: true });
    addEventListener("resize", ask);
    return () => { clearTimeout(late); cancelAnimationFrame(raf); removeEventListener("scroll", ask); removeEventListener("resize", ask); };
  }, [path]);
  return tone;
}

export function SiteHeader({ initialTone = "paper" }: { initialTone?: "paper" | "brand" }) {
  const { user } = useAuth();
  const cart = useCartCount();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const live = useTone(path);
  const [mounted, setMounted] = useState(false);
  const [menu, setMenu] = useState<number | null>(null);
  const [drawer, setDrawer] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => setMounted(true), []);
  useEffect(() => { setMenu(null); setDrawer(false); }, [path]);
  useEffect(() => {
    document.documentElement.style.overflow = drawer ? "hidden" : "";
    return () => { document.documentElement.style.overflow = ""; };
  }, [drawer]);
  useEffect(() => {
    if (menu === null && !drawer) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setMenu(null); setDrawer(false); } };
    const away = (e: PointerEvent) => { if (!navRef.current?.contains(e.target as Node)) setMenu(null); };
    addEventListener("keydown", esc);
    addEventListener("pointerdown", away);
    return () => { removeEventListener("keydown", esc); removeEventListener("pointerdown", away); };
  }, [menu, drawer]);

  const tone = drawer ? "paper" : mounted ? live.tone : initialTone;
  const clear = !drawer && (mounted ? live.top : true);

  // Mouse opens on hover; touch and keyboard use the click.
  const hover = (i: number | null) => (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    clearTimeout(closeTimer.current);
    if (i === null) closeTimer.current = setTimeout(() => setMenu(null), 160);
    else setMenu(i);
  };

  return (
    <header className="k-header" data-open={drawer || undefined} data-t={tone} data-clear={clear || undefined}>
      <div className="k-wrap k-header-in">
        <Link to="/" aria-label="KORE home" className="k-logo-link"><Logo /></Link>

        <nav ref={navRef} aria-label="Main" className="k-nav">
          {MENUS.map((m, i) => (
            <div key={m.label} className="k-nav-item" onPointerEnter={hover(i)} onPointerLeave={hover(null)}>
              <button type="button" aria-expanded={menu === i} onClick={(e) => { if (e.detail === 0 || menu !== i) setMenu(menu === i ? null : i); }}>
                {m.label}<Chevron />
              </button>
              {menu === i && (
                <div className="k-menu">
                  {m.items.map((it) => (
                    <Link key={it.label} to={it.to as any} params={it.params as any} onClick={() => setMenu(null)}>
                      <span>{it.label}</span><small>{it.note}</small>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ))}
          {LINKS.map((l) => <Link key={l.to} to={l.to} className="k-nav-link">{l.label}</Link>)}
        </nav>

        <div className="k-header-end">
          <ThemeSwitch className="k-header-icon" />
          <Link to={(user ? "/dashboard" : "/login") as any} className="k-signin">{user ? "My space" : "Sign in"}</Link>
          {cart > 0
            ? <Link to="/cart" className="k-btn k-btn-s k-btn-tint">Bag ({cart})</Link>
            : <Link to="/contact" className="k-btn k-btn-s k-btn-tint k-hide-s">Contact</Link>}
          <Link to="/collection" className="k-btn k-btn-s k-btn-solid k-hide-s">View collection <Arrow /></Link>
          <button type="button" className="k-burger" aria-expanded={drawer} aria-label={drawer ? "Close menu" : "Open menu"} onClick={() => setDrawer((v) => !v)}>
            <svg viewBox="0 0 20 20" width="20" height="20" stroke="currentColor" aria-hidden>
              {drawer ? <path d="m4 4 12 12M16 4 4 16" /> : <path d="M2 5h16M2 10h16M2 15h16" />}
            </svg>
          </button>
        </div>
      </div>

      {drawer && (
        <div className="k-drawer">
          <div className="k-wrap">
            {MENUS.map((m) => (
              <section key={m.label}>
                <p className="k-mono k-dim">[{m.label}]</p>
                {m.items.map((it) => (
                  <Link key={it.label} to={it.to as any} params={it.params as any} onClick={() => setDrawer(false)}>{it.label}</Link>
                ))}
              </section>
            ))}
            <section>
              <p className="k-mono k-dim">[More]</p>
              {LINKS.map((l) => <Link key={l.to} to={l.to} onClick={() => setDrawer(false)}>{l.label}</Link>)}
              <a href={whatsappUrl()} target="_blank" rel="noreferrer">WhatsApp</a>
            </section>
            <ThemePanelBody />
            <div className="k-row k-drawer-cta">
              <Link to={(user ? "/dashboard" : "/login") as any} className="k-btn k-btn-soft">{user ? "My space" : "Sign in"}</Link>
              <Link to="/collection" className="k-btn k-btn-ink">View collection <Arrow /></Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
