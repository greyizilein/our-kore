import { lazy, Suspense, useEffect, type ReactNode } from "react";
import { SiteHeader } from "./site-header";
import { SiteFooter } from "./site-footer";

const ChatWidget = lazy(() => import("./chat-widget").then((m) => ({ default: m.ChatWidget })));

/** The company-site frame: fixed opaque header, one section per screen, the closing footer. */
export function HouseShell({ children }: { children: ReactNode }) {
  return (
    <div className="house">
      <a href="#main" className="skip">
        Skip to content
      </a>
      <SiteHeader />
      <main id="main">{children}</main>
      <SiteFooter flush />
      <Suspense fallback={null}>
        <ChatWidget />
      </Suspense>
    </div>
  );
}

/** Marks elements with data-on="1" while they are in view (used by the two scroll moments). */
export function useInView(selector: string, opts: { threshold?: number; rootMargin?: string; once?: boolean } = {}) {
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>(selector));
    if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      els.forEach((e) => (e.dataset.on = "1"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const en of entries) {
          const el = en.target as HTMLElement;
          if (en.isIntersecting) el.dataset.on = "1";
          else if (!opts.once) el.dataset.on = "0";
        }
      },
      { threshold: opts.threshold ?? 0.5, rootMargin: opts.rootMargin },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [selector]);
}
