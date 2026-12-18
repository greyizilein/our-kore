import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth/auth-context";
import { useCartCount } from "@/lib/cart-store";

// Company navigation: what KORE makes, how the house works, how ownership
// works, how to join, what it writes, who it is. One primary action.
export const HOUSE_NAV = [
  { to: "/collection", label: "Collection" },
  { to: "/system", label: "System" },
  { to: "/registry", label: "Registry" },
  { to: "/membership", label: "Membership" },
  { to: "/journal", label: "Journal" },
  { to: "/atelier", label: "Company" },
] as const;

export function SiteHeader() {
  const { user } = useAuth();
  const cartCount = useCartCount();
  const [open, setOpen] = useState(false);
  const path = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <header className="house-nav">
        <div className="bar">
          <Link to="/" className="mark" aria-label="KORE, home">
            KORE
          </Link>
          <nav aria-label="Main">
            {HOUSE_NAV.map((n) => (
              <Link key={n.to} to={n.to}>
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="util">
            <Link to={user ? "/dashboard" : "/login"} search={{} as any} className="hide-sm">
              {user ? "My space" : "Sign in"}
            </Link>
            <Link to="/cart" className="hide-sm num" aria-label={`Bag, ${cartCount} items`}>
              Bag{cartCount > 0 ? ` (${cartCount})` : ""}
            </Link>
            <Link to="/product/$slug" params={{ slug: "formme-i-full-set" }} className="cta">
              Order FORMME I
            </Link>
            <button
              type="button"
              className="menu-btn"
              aria-expanded={open}
              aria-controls="house-sheet"
              onClick={() => setOpen((v) => !v)}
            >
              {open ? "Close" : "Menu"}
            </button>
          </div>
        </div>
      </header>
      {open && (
        <div id="house-sheet" className="house-sheet" role="dialog" aria-label="Menu">
          {HOUSE_NAV.map((n) => (
            <Link key={n.to} to={n.to}>
              {n.label}
            </Link>
          ))}
          <div className="small" style={{ marginTop: 24, display: "grid", gap: 4 }}>
            <Link to={user ? "/dashboard" : "/login"} search={{} as any}>{user ? "My space" : "Sign in"}</Link>
            <Link to="/cart">Bag{cartCount > 0 ? ` (${cartCount})` : ""}</Link>
            <Link to="/manifesto">Manifesto</Link>
            <Link to="/inventory">Inventory</Link>
            <Link to="/contact">Contact</Link>
          </div>
        </div>
      )}
    </>
  );
}
