import { createFileRoute, Link } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { SiteShell } from "@/components/chrome/site-shell";
import { useCart, totals } from "@/lib/cart-store";
import { formatPrice } from "@/lib/products";
import { useAuth } from "@/lib/auth/auth-context";
import { useServerFn } from "@tanstack/react-start";
import { initPaystackCheckout } from "@/lib/paystack.functions";
import { WhatsAppHandoffButton } from "@/components/chrome/whatsapp-handoff-button";
import { SHIPPING_OPTIONS } from "@/lib/shipping";
import { FadeUp } from "@/lib/animation";

export const Route = createFileRoute("/checkout")({
  component: Page,
  head: () => ({
    meta: [
      { title: "Checkout | KORE" },
      { name: "description", content: "Quiet, considered checkout." },
    ],
  }),
});

function Page() {
  const { user, session } = useAuth();
  const lines = useCart();
  const { enriched, subtotal, currency } = totals(lines);
  const [shipping, setShipping] = useState("std");
  const [placing, setPlacing] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [agreed, setAgreed] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const initFn = useServerFn(initPaystackCheckout);
  const [held, setHeld] = useState<{ numbers: string[]; until: string; url: string } | null>(null);

  const ship = SHIPPING_OPTIONS.find((s) => s.id === shipping)!;
  const total = subtotal + ship.price;

  if (enriched.length === 0) {
    return (
      <SiteShell>
        <section className="pt-32 max-w-2xl mx-auto px-6 text-center min-h-[60vh]">
          <p className="k-mono k-dim mb-4">Checkout</p>
          <h1 className="k-h3 mb-6">Your bag is empty</h1>
          <Link to="/collection" className="k-btn k-btn-ink">
            Browse collection
          </Link>
        </section>
      </SiteShell>
    );
  }

  const onPay = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setPlacing(true);

    try {
      const formData = formRef.current ? new FormData(formRef.current) : new FormData();
      const address: Record<string, string> = {};
      formData.forEach((v, k) => { address[k] = String(v); });

      const items = enriched.map((l) => ({
        slug: l.slug, size: l.size, color: l.color, qty: l.qty,
      }));

      const { authorization_url, held: numbers, heldUntil } = await initFn({
        data: {
          token: session?.access_token,
          email: user?.email ?? address.email ?? "",
          items,
          shipping_method: shipping,
          address_json: address,
        },
      });

      if (numbers.length && heldUntil) {
        // Say which number is theirs before they leave to pay.
        setHeld({ numbers, until: new Date(heldUntil).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }), url: authorization_url });
        setTimeout(() => { window.location.href = authorization_url; }, 4000);
      } else window.location.href = authorization_url;
    } catch (e: any) {
      setErr(e?.message ?? "Could not start payment. Please try again.");
      setPlacing(false);
    }
  };

  return (
    <SiteShell>
      <section className="k-wrap k-top pb-32 min-h-[70vh]">
        <div className="mb-12">
          <p className="k-mono k-dim mb-2">Checkout</p>
          <h1 className="k-h3">Almost yours</h1>
        </div>

        {err && (
          <div className="mb-8 px-4 py-3 border border-destructive/30 bg-destructive/10 text-sm text-destructive">
            {err}
          </div>
        )}

        {held && (
          <div role="status" className="mb-8 px-4 py-4 bg-foreground/[0.06]">
            <p className="k-lead">{held.numbers.length === 1 ? `Number ${held.numbers[0]} is held for you` : `Numbers ${held.numbers.join(", ")} are held for you`} until {held.until}.</p>
            <p className="text-sm text-muted-foreground mt-1">Taking you to Paystack. <a href={held.url} className="text-accent underline">Go now</a></p>
          </div>
        )}

        <div className="grid lg:grid-cols-[1.3fr_1fr] gap-16">
          <form ref={formRef} onSubmit={onPay} className="space-y-12">
            {/* Address */}
            <FadeUp>
              <fieldset className="space-y-5">
                <Legend n="I" title="Delivery to" />
                <div className="grid md:grid-cols-2 gap-4">
                  <Field name="full_name" label="Full name" required />
                  <Field name="email" label="Email" type="email" required defaultValue={user?.email} />
                  <Field name="phone" label="Phone" type="tel" />
                  <Field name="country" label="Country" required defaultValue="Nigeria" />
                  <div className="md:col-span-2"><Field name="address" label="Street address" required /></div>
                  <Field name="city" label="City" required />
                  <Field name="postal_code" label="Postal code" />
                </div>
              </fieldset>
            </FadeUp>

            {/* Shipping */}
            <FadeUp delay={0.08}>
              <fieldset className="space-y-5">
                <Legend n="II" title="How it travels" />
                <div className="space-y-2">
                  {SHIPPING_OPTIONS.map((s) => (
                    <motion.label
                      key={s.id}
                      className={`flex items-center justify-between gap-4 px-5 py-4 border cursor-pointer transition-colors ${
                        shipping === s.id ? "border-foreground bg-muted/30" : "border-border/50 hover:border-foreground/60"
                      }`}
                      animate={shipping === s.id ? { scale: 1.01 } : { scale: 1 }}
                      transition={{ duration: 0.2 }}
                    >
                      <input type="radio" name="ship" value={s.id} checked={shipping === s.id} onChange={() => setShipping(s.id)} className="sr-only" />
                      <div>
                        <p className="font-display text-lg">{s.label}</p>
                        <p className="text-xs text-muted-foreground">{s.note}</p>
                      </div>
                      <p className="tabular-nums text-sm">{s.price === 0 ? "Free" : formatPrice(s.price, currency)}</p>
                    </motion.label>
                  ))}
                </div>
              </fieldset>
            </FadeUp>

            {/* Payment */}
            <FadeUp delay={0.14}>
              <fieldset className="space-y-5">
                <Legend n="III" title="Payment" />
                <div className="px-5 py-4 border border-border/60 bg-muted/20 text-sm text-muted-foreground">
                  Secured by <span className="text-foreground">Paystack</span>. You'll be taken to Paystack's hosted page to pay by card, bank transfer, USSD or Apple Pay. We never see your card details.
                </div>
                <label className="flex items-start gap-3 text-sm cursor-pointer select-none">
                  <span
                    onClick={() => setAgreed((v) => !v)}
                    className={`mt-0.5 shrink-0 w-4 h-4 border flex items-center justify-center transition-colors ${
                      agreed ? "border-accent bg-accent" : "border-border bg-transparent"
                    }`}
                    role="checkbox"
                    aria-checked={agreed}
                    tabIndex={0}
                    onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); setAgreed((v) => !v); } }}
                  >
                    {agreed && <span className="text-paper text-[10px] leading-none">✓</span>}
                  </span>
                  <span onClick={() => setAgreed((v) => !v)}>
                    I've read the{" "}
                    <Link to="/manifesto" className="text-accent" onClick={(e) => e.stopPropagation()}>manifesto</Link>
                    {" "}and accept the terms.
                  </span>
                </label>
              </fieldset>
            </FadeUp>

            <div className="flex flex-wrap items-center gap-3">
              <motion.button
                type="submit"
                disabled={placing || !agreed}
                className="k-btn k-btn-ink disabled:opacity-50"
                whileTap={{ scale: 0.97 }}
              >
                {placing ? "Opening Paystack…" : `Pay ${formatPrice(total, currency)}`}
              </motion.button>
              <WhatsAppHandoffButton
                context={`Checkout question — bag total ${formatPrice(total, currency)}, ${enriched.length} item(s)`}
                label="Question? WhatsApp us"
              />
            </div>
          </form>

          <aside className="lg:sticky lg:top-28 self-start bg-foreground/[0.06] p-8 space-y-6">
            <h2 className="k-mono k-dim">Your bag</h2>
            <ul className="space-y-3">
              {enriched.map((l) => (
                <li key={`${l.slug}-${l.size}-${l.color}`} className="flex gap-4 py-4">
                  <div className="relative w-16 aspect-[3/4] bg-muted/30 shrink-0">
                    <img src={l.product.images[0]} alt="" className="absolute inset-0 h-full w-full object-cover object-top" />
                  </div>
                  <div className="flex-1 text-sm">
                    <p className="font-display">{l.product.name}</p>
                    <p className="text-xs text-muted-foreground">{l.color} · {l.size} · ×{l.qty}</p>
                  </div>
                  <p className="text-sm tabular-nums">{formatPrice(l.subtotal, l.product.currency)}</p>
                </li>
              ))}
            </ul>
            <div className="space-y-2 text-sm pt-4">
              <Row label="Subtotal" value={formatPrice(subtotal, currency)} />
              <Row label="Shipping" value={ship.price === 0 ? "Free" : formatPrice(ship.price, currency)} />
              <Row label="Tax" value="Inclusive" muted />
            </div>
            <div className="pt-4 flex justify-between font-display text-xl">
              <span>Total</span>
              <span className="tabular-nums">{formatPrice(total, currency)}</span>
            </div>
            <Link to="/cart" className="k-mono block text-center text-muted-foreground hover:text-foreground">
              Edit bag
            </Link>
          </aside>
        </div>
      </section>
    </SiteShell>
  );
}

function Legend({ n, title }: { n: string; title: string }) {
  return (
    <legend className="flex items-baseline gap-4 mb-2">
      <span className="k-lead text-accent">{n}</span>
      <span className="k-lead">{title}</span>
    </legend>
  );
}
function Field({ name, label, type = "text", required, defaultValue }: { name: string; label: string; type?: string; required?: boolean; defaultValue?: string }) {
  return (
    <div className="space-y-2">
      <label className="k-mono k-dim">{label}{required && " *"}</label>
      <input name={name} type={type} required={required} defaultValue={defaultValue} className="k-field w-full transition-colors duration-200" />
    </div>
  );
}
function Row({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className={`flex justify-between ${muted ? "text-muted-foreground" : ""}`}>
      <span>{label}</span><span className="tabular-nums">{value}</span>
    </div>
  );
}
