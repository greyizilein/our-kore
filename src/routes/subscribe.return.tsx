import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { SiteShell } from "@/components/chrome/site-shell";
import { useAuth } from "@/lib/auth/auth-context";
import { verifySubscriptionPayment } from "@/lib/paystack.functions";

export const Route = createFileRoute("/subscribe/return")({
  component: Page,
  validateSearch: (s: Record<string, unknown>) => ({
    reference: typeof s.reference === "string" ? s.reference : (typeof s.trxref === "string" ? s.trxref : ""),
    tier: typeof s.tier === "string" ? s.tier : "circle",
  }),
  head: () => ({ meta: [{ title: "Confirming membership | KORE" }] }),
});

function Page() {
  const { reference, tier } = Route.useSearch();
  const { session } = useAuth();
  const verify = useServerFn(verifySubscriptionPayment);
  const [state, setState] = useState<"verifying" | "ok" | "fail">("verifying");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (!reference) { setState("fail"); setMsg("Missing payment reference."); return; }
    verify({ data: { token: session?.access_token, reference, tier } })
      .then((r) => {
        if (r.success) setState("ok");
        else { setState("fail"); setMsg(`Status: ${r.status}`); }
      })
      .catch((e: any) => { setState("fail"); setMsg(e?.message ?? "Verification failed."); });
  }, [reference, verify, session?.access_token, tier]);

  return (
    <SiteShell>
      <section className="min-h-[60vh] grid place-items-center px-6 text-center pt-32">
        <div className="max-w-lg">
          {state === "verifying" && (
            <>
              <p className="k-mono k-dim mb-3">One moment</p>
              <h1 className="k-lead">Confirming your membership…</h1>
            </>
          )}
          {state === "ok" && (
            <>
              <p className="k-mono k-dim mb-3">Welcome</p>
              <h1 className="k-h3 mb-4">You're in. Finally.</h1>
              <p className="text-sm text-muted-foreground mb-8">
                Your membership is confirmed. Head to your space to see your benefits.
              </p>
              <div className="flex gap-3 justify-center">
                <Link to="/dashboard" className="k-btn k-btn-ink">
                  My space
                </Link>
                <Link to="/collection" className="k-btn k-btn-soft">
                  Browse collection
                </Link>
              </div>
            </>
          )}
          {state === "fail" && (
            <>
              <p className="k-mono text-destructive mb-3">Not confirmed</p>
              <h1 className="k-lead mb-4">We couldn't verify the payment.</h1>
              <p className="text-sm text-muted-foreground mb-6">{msg}</p>
              <Link to="/membership" className="k-btn k-btn-ink">
                Back to membership
              </Link>
            </>
          )}
        </div>
      </section>
    </SiteShell>
  );
}
