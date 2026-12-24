import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { SiteShell } from "@/components/chrome/site-shell";
import { LazyVideo } from "@/components/chrome/lazy-video";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/kore-supabase/client";
import { useAuth } from "@/lib/auth/auth-context";
import { LockScreen } from "@/components/registry/lock-screen";
import { readLock, unlockAvailable, type Lock } from "@/lib/unlock";

export const Route = createFileRoute("/login")({
  component: Page,
  validateSearch: (s: Record<string, unknown>) => ({
    redirect: typeof s.redirect === "string" ? s.redirect : "/dashboard",
    mode: (s.mode === "signup" ? "signup" : "signin") as "signin" | "signup",
  }),
  head: () => ({
    meta: [
      { title: "Sign in | KORE" },
      { name: "description", content: "Members enter here." },
    ],
  }),
});

function Page() {
  const { redirect, mode: initialMode } = Route.useSearch();
  const navigate = useNavigate();
  const { session } = useAuth();
  const [mode, setMode] = useState<"signin" | "signup">(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // A device that knows its owner shows their card instead of the form.
  const [lock, setLock] = useState<Lock | null>(null);
  useEffect(() => {
    const known = readLock();
    if (known && initialMode === "signin") unlockAvailable().then((ok) => ok && setLock(known));
  }, [initialMode]);

  useEffect(() => {
    if (session) navigate({ to: redirect });
  }, [session, redirect, navigate]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (!email || !password) {
      setError("Email and password are required.");
      return;
    }
    setLoading(true);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        navigate({ to: redirect });
      } else {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { full_name: name || null },
          },
        });
        if (error) throw error;
        setInfo("Check your inbox to confirm your email, then sign in.");
        setMode("signin");
      }
    } catch (err: any) {
      setError(err?.message ?? "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  if (lock && !session) {
    return <SiteShell><LockScreen lock={lock} onOpen={() => navigate({ to: redirect })} onPassword={() => setLock(null)} onForget={() => setLock(null)} /></SiteShell>;
  }

  return (
    <SiteShell>
      <section className="k-wrap k-login">
        <div className="k-login-form">
          <p className="k-mono k-dim mb-4">Member Access</p>
          <h1 className="k-h1">{mode === "signin" ? "Sign in" : "Create an account"}</h1>
          <p className="k-body k-muted mt-4 mb-10">
            {mode === "signin" ? "New to KORE? " : "Already a member? "}
            <button type="button" onClick={() => setMode(mode === "signin" ? "signup" : "signin")} className="k-link !text-base">
              {mode === "signin" ? "Create an account" : "Sign in"}
            </button>
          </p>

          {error && (
            <div role="alert" className="mb-4 px-4 py-3 border border-destructive/30 bg-destructive/10 text-sm text-destructive">
              {error}
            </div>
          )}
          {info && (
            <div role="status" className="mb-4 px-4 py-3 border border-accent/30 bg-accent/10 text-sm text-accent">
              {info}
            </div>
          )}

          <form onSubmit={onSubmit} className="space-y-5">
            {mode === "signup" && (
              <div className="space-y-2">
                <label className="k-mono k-dim" htmlFor="login-full">Full name</label>
                <input
                  id="login-full"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="k-field w-full"
                  placeholder="Your name"
                  autoComplete="name"
                />
              </div>
            )}
            <div className="space-y-2">
              <label className="k-mono k-dim" htmlFor="login-email">Email</label>
                <input
                  id="login-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="k-field w-full"
                placeholder="you@email.com"
                autoComplete="email"
                required
              />
            </div>
            <div className="space-y-2">
              <label className="k-mono k-dim" htmlFor="login-password">Password</label>
                <input
                  id="login-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="k-field w-full"
                placeholder="••••••••"
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
                required
                minLength={6}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="k-btn k-btn-ink w-full disabled:opacity-50"
            >
              {loading ? "One moment" : mode === "signin" ? "Sign in" : "Create account"}
            </button>
          </form>
          {mode === "signin" && <p className="mt-6"><Link to="/forgot-password" className="k-link">Forgot your password?</Link></p>}
        </div>
        <div className="k-login-film">
          <LazyVideo src="/media/face-studio.mp4" className="absolute inset-0 h-full w-full" position="50% 40%" />
          <p className="k-lead absolute bottom-10 left-10 right-10 text-white [text-shadow:0_1px_12px_rgba(0,0,0,.6)]">"Built for the body that moves with purpose."</p>
        </div>
      </section>
    </SiteShell>
  );
}
