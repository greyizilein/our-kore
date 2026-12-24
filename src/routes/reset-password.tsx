import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth/auth-context";
import { useState } from "react";
import { SiteShell } from "@/components/chrome/site-shell";
import { supabase } from "@/integrations/kore-supabase/client";

export const Route = createFileRoute("/reset-password")({
  component: Page,
  head: () => ({ meta: [{ title: "Reset password | KORE" }] }),
});

function Page() {
  const navigate = useNavigate();
  const { session, loading: checking } = useAuth();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) setError(error.message);
    else navigate({ to: "/dashboard" });
  };

  return (
    <SiteShell>
      <div className="max-w-md mx-auto px-6 py-24">
        <p className="k-mono k-dim mb-4">Reset</p>
        <h1 className="k-h3 mb-2">Set a new password</h1>
        <p className="text-sm text-muted-foreground mb-10">Choose a strong password.</p>

        {!checking && !session ? (
          <p className="text-sm">This page opens from the link in your email. <Link to="/forgot-password" className="underline">Send me a new link</Link></p>
        ) : <form onSubmit={onSubmit} className="space-y-5">
          {error && <div className="px-4 py-3  bg-destructive/10 text-sm text-destructive">{error}</div>}
          <div className="space-y-2">
            <label className="k-mono k-dim">New password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              className="k-field w-full"
              placeholder="••••••••"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="k-btn k-btn-ink w-full disabled:opacity-50"
          >
            {loading ? "..." : "Update password"}
          </button>
        </form>}
      </div>
    </SiteShell>
  );
}
