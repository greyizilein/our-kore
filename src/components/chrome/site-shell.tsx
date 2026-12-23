import { useReleased } from "@/lib/released";
import { lazy, Suspense, type ReactNode } from "react";
import { Announcement, SiteHeader } from "./site-header";
import { SiteFooter } from "./site-footer";

// Defer the chat widget out of the initial bundle: it's not LCP-critical.
const ChatWidget = lazy(() => import("./chat-widget").then((m) => ({ default: m.ChatWidget })));

export function SiteShell({
  children,
  padTop = true,
  home = false,
}: {
  children: ReactNode;
  /** false when the page opens on a colour field that runs up behind the header. */
  padTop?: boolean;
  /** The front page carries the announcement bar and no floating WhatsApp button. */
  home?: boolean;
}) {
  useReleased(); // lets the bag and saved pieces resolve on any page
  return (
    <div className="k-site">
      <a href="#main" className="k-skip">Skip to content</a>
      {home && <Announcement />}
      <SiteHeader initialTone={padTop ? "paper" : "brand"} />
      <main id="main" className={padTop ? undefined : "k-under"}>{children}</main>
      <SiteFooter />
      {!home && <Suspense fallback={null}><ChatWidget /></Suspense>}
    </div>
  );
}
