import { createFileRoute, Link } from "@tanstack/react-router";
import { motion, AnimatePresence } from "framer-motion";
import { SiteShell } from "@/components/chrome/site-shell";
import { useCart, cart, totals } from "@/lib/cart-store";
import { formatPrice } from "@/lib/products";
import { FadeUp } from "@/lib/animation";

export const Route = createFileRoute("/cart")({
  component: Page,
  head: () => ({
    meta: [
      { title: "Bag | KORE" },
      { name: "description", content: "Items waiting for you." },
    ],
  }),
});

function Page() {
  const lines = useCart();
  const { enriched, subtotal, currency } = totals(lines);

  return (
    <SiteShell>
      <section className="k-wrap k-top pb-32 min-h-[70vh]">
        <div className="mb-12 flex items-end justify-between">
          <div>
            <p className="k-mono k-dim mb-2">Your Bag</p>
            <h1 className="k-h3">
              {enriched.length === 0 ? "Your bag is empty" : <>{enriched.length} piece{enriched.length > 1 ? "s" : ""}</>}
            </h1>
          </div>
          {enriched.length > 0 && (
            <button onClick={() => cart.clear()} className="k-mono text-muted-foreground hover:text-foreground">
              Clear bag
            </button>
          )}
        </div>

        {enriched.length === 0 ? (
          <motion.div
            className="py-24 text-center"
            animate={{ y: [0, -6, 0] }}
            transition={{ repeat: Infinity, duration: 3.5, ease: "easeInOut" }}
          >
            <p className="text-muted-foreground mb-6">Nothing held yet.</p>
            <Link to="/collection" className="k-btn k-btn-ink">
              Browse collection
            </Link>
          </motion.div>
        ) : (
          <div className="grid lg:grid-cols-[1fr_360px] gap-16">
            <ul className="space-y-3">
              <AnimatePresence>
                {enriched.map((l, i) => (
                  <motion.li
                    key={`${l.slug}-${l.size}-${l.color}`}
                    className="flex gap-6 py-8"
                    initial={{ opacity: 0, x: -16 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 16, height: 0, marginTop: 0, paddingTop: 0, paddingBottom: 0, overflow: "hidden" }}
                    transition={{ delay: i * 0.05, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <Link to="/product/$slug" params={{ slug: l.slug }} className="group block w-24 sm:w-32 shrink-0">
                      <div className="relative aspect-[3/4] bg-muted/30 overflow-hidden">
                        <img src={l.product.images[0]} alt={l.product.name} className="absolute inset-0 h-full w-full object-cover object-top transition-transform duration-700 group-hover:scale-[1.05]" />
                      </div>
                    </Link>
                    <div className="flex-1 flex flex-col">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="k-mono k-dim">N° {l.product.number}</p>
                          <Link to="/product/$slug" params={{ slug: l.slug }} className="font-display text-xl mt-1 block hover:underline">
                            {l.product.name}
                          </Link>
                          <p className="text-xs text-muted-foreground mt-2">{l.color} · Size {l.size}</p>
                        </div>
                        <p className="tabular-nums font-display">{formatPrice(l.subtotal, l.product.currency)}</p>
                      </div>
                      <div className="mt-auto flex items-center justify-between pt-4">
                        <div className="flex items-center bg-foreground/[0.08]">
                          <button onClick={() => cart.setQty(i, l.qty - 1)} className="px-3 py-1 hover:bg-muted transition-colors">−</button>
                          <motion.span
                            key={l.qty}
                            className="px-4 text-sm tabular-nums"
                            initial={{ scale: 1.3 }}
                            animate={{ scale: 1 }}
                            transition={{ duration: 0.2 }}
                          >
                            {l.qty}
                          </motion.span>
                          <button onClick={() => cart.setQty(i, l.qty + 1)} className="px-3 py-1 hover:bg-muted transition-colors">+</button>
                        </div>
                        <button onClick={() => cart.remove(i)} className="k-mono text-muted-foreground hover:text-destructive transition-colors">
                          Remove
                        </button>
                      </div>
                    </div>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>

            <aside className="lg:sticky lg:top-28 self-start bg-foreground/[0.06] p-8 space-y-6">
              <h2 className="k-mono k-dim">Summary</h2>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between"><span>Subtotal</span><span className="tabular-nums">{formatPrice(subtotal, currency)}</span></div>
                <div className="flex justify-between text-muted-foreground"><span>Shipping</span><span>{subtotal >= 50000 ? "Free" : "From free · select at checkout"}</span></div>
                <div className="flex justify-between text-muted-foreground"><span>Tax</span><span>Included</span></div>
              </div>
              <div className="pt-4 flex justify-between font-display text-xl">
                <span>Total</span>
                <span className="tabular-nums">{formatPrice(subtotal, currency)}</span>
              </div>
              <Link to="/checkout" className="k-btn k-btn-ink block w-full">
                Checkout
              </Link>
              <p className="k-mono k-dim text-center">
                Free worldwide shipping over {formatPrice(50000, currency)}
              </p>
            </aside>
          </div>
        )}
      </section>
    </SiteShell>
  );
}
