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
        <h1 className="k-h1">This page isn't in the wardrobe</h1>
        <p className="k-body">The address may have changed, or the page was never made.</p>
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
      { name: "theme-color", content: "#1230B4" },
      { property: "og:title", content: "KORE — Intelligent Casualwear" },
      { property: "og:description", content: "KORE designs intelligent casualwear: a small, considered wardrobe that thinks with you." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "KORE — Intelligent Casualwear" },
      { name: "twitter:description", content: "KORE designs intelligent casualwear: a small, considered wardrobe that thinks with you." },
      { property: "og:image", content: "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/7081a335-e22d-407d-8473-3017299dff68/id-preview-2b8be98d--9963dd25-c3c7-4f8a-9da4-08ab6bbf3630.lovable.app-1778606263369.png" },
      { name: "twitter:image", content: "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/7081a335-e22d-407d-8473-3017299dff68/id-preview-2b8be98d--9963dd25-c3c7-4f8a-9da4-08ab6bbf3630.lovable.app-1778606263369.png" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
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
