import { lazy, Suspense, type ReactNode } from "react";
import { SiteHeader } from "./site-header";
import { SiteFooter } from "./site-footer";

// Defer the chat widget out of the initial bundle — it's not LCP-critical.
const ChatWidget = lazy(() => import("./chat-widget").then((m) => ({ default: m.ChatWidget })));

export function SiteShell({
  children,
  padTop = true,
  flushFooter = false,
}: {
  children: ReactNode;
  padTop?: boolean;
  /** Footer sits directly under the last section, with no gap (for pages that end on a full-bleed block). */
  flushFooter?: boolean;
}) {
  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <main className={padTop ? "flex-1 pt-20" : "flex-1"}>{children}</main>
      <SiteFooter flush={flushFooter} />
      <Suspense fallback={null}><ChatWidget /></Suspense>
    </div>
  );
}
