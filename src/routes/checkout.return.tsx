import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { SiteShell } from "@/components/chrome/site-shell";
import { verifyPaystackPayment } from "@/lib/paystack.functions";
import { cart } from "@/lib/cart-store";

export const Route = createFileRoute("/checkout/return")({
  component: Page,
  validateSearch: (s: Record<string, unknown>) => ({
    reference: typeof s.reference === "string" ? s.reference : (typeof s.trxref === "string" ? s.trxref : ""),
  }),
  head: () => ({ meta: [{ title: "Confirming payment | KORE" }] }),
});

function Page() {
  const { reference } = Route.useSearch();
  const verify = useServerFn(verifyPaystackPayment);
  const [state, setState] = useState<"verifying" | "ok" | "review" | "fail">("verifying");
  const [msg, setMsg] = useState<string>("");

  useEffect(() => {
    if (!reference) { setState("fail"); setMsg("Missing payment reference."); return; }
    verify({ data: { reference } })
      .then((r) => {
        if (r.success) { cart.clear(); setState("ok"); }
        else if (r.review) { cart.clear(); setState("review"); }
        else { setState("fail"); setMsg(`Status: ${r.status}`); }
      })
      .catch((e: any) => { setState("fail"); setMsg(e?.message ?? "Verification failed."); });
  }, [reference, verify]);

  return (
    <SiteShell>
      <section className="min-h-[60vh] grid place-items-center px-6 text-center pt-32">
        <div className="max-w-lg">
          {state === "verifying" && (
            <>
              <p className="k-mono k-dim mb-3">One moment</p>
              <h1 className="k-lead">Confirming your payment…</h1>
            </>
          )}
          {state === "ok" && (
            <>
              <p className="k-mono k-dim mb-3">Received</p>
              <h1 className="k-h3 mb-4">Thank you. Truly.</h1>
              <p className="text-sm text-muted-foreground mb-8">Your order is recorded. The atelier will be in touch with shipping details shortly.</p>
              <div className="flex gap-3 justify-center">
                <Link to="/dashboard" search={{ panel: "orders" }} className="k-btn k-btn-ink">My space</Link>
                <Link to="/collection" className="k-btn k-btn-soft">Keep browsing</Link>
              </div>
            </>
          )}
          {state === "review" && (
            <>
              <h1 className="k-lead mb-4">KORE is checking this payment.</h1>
              <p className="text-sm text-muted-foreground mb-6">Your money arrived, but it does not match the price we expected. Do not pay again. The house will contact you. Reference {reference}.</p>
              <Link to="/contact" className="k-btn k-btn-ink">Message the house</Link>
            </>
          )}
          {state === "fail" && (
            <>
              <p className="k-mono text-destructive mb-3">Payment not confirmed</p>
              <h1 className="k-lead mb-4">We couldn't verify the payment.</h1>
              <p className="text-sm text-muted-foreground mb-6">{msg}</p>
              <Link to="/cart" className="k-btn k-btn-ink">Back to bag</Link>
            </>
          )}
        </div>
      </section>
    </SiteShell>
  );
}
