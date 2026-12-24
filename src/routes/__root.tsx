import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";

import appCss from "../styles.css?url";
import { BOOT_SCRIPT, ThemeProvider } from "@/lib/theme/theme-context";
import { SiteTheme } from "@/lib/theme/site-theme";
import { SiteShell } from "@/components/chrome/site-shell";
import { Arrow } from "@/components/house/bits";
import { AuthProvider } from "@/lib/auth/auth-context";
import { PageContentProvider } from "@/lib/cms/page-content";
import { UserSyncProvider } from "@/components/chrome/user-sync-provider";

function NotFoundComponent() {
  return (
    <SiteShell>
      <section className="k-wrap k-message">
        <h1 className="k-h1">Page not found</h1>
        <p className="k-body">The page you're looking for doesn't exist or has been moved.</p>
        <Link to="/" className="k-btn k-btn-ink">Back to KORE <Arrow /></Link>
      </section>
    </SiteShell>
  );
}

function ErrorComponent({ error, reset }: { error: unknown; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  return (
    <section className="k-wrap k-message">
      <h1 className="k-h1">This page didn't load</h1>
      <p className="k-body">Something went wrong on our side. Try again, or go back to the start.</p>
      <div className="k-row">
        <button className="k-btn k-btn-ink" onClick={() => { router.invalidate(); reset(); }}>Try again</button>
        <a href="/" className="k-btn k-btn-soft">Go home</a>
      </div>
    </section>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "KORE — Intelligent Casualwear" },
      { name: "description", content: "KORE designs intelligent casualwear: a small, considered wardrobe that thinks with you." },
      { name: "theme-color", content: "#741C2B" },
      { property: "og:title", content: "KORE — Intelligent Casualwear" },
      { property: "og:description", content: "KORE designs intelligent casualwear: a small, considered wardrobe that thinks with you." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "KORE — Intelligent Casualwear" },
      { name: "twitter:description", content: "KORE designs intelligent casualwear: a small, considered wardrobe that thinks with you." },
      { property: "og:image", content: "https://kore-umber-eta.vercel.app/og.jpg" },
      { name: "twitter:image", content: "https://kore-umber-eta.vercel.app/og.jpg" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", type: "image/png", sizes: "64x64", href: "/favicon.png" },
      { rel: "icon", type: "image/svg+xml", sizes: "any", href: "/favicon.svg" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="face-modern" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT }} />
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <UserSyncProvider>
            <PageContentProvider>
              <SiteTheme />
              <Outlet />
            </PageContentProvider>
          </UserSyncProvider>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
