import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { Act, fmtDay, problem } from "@/components/registry/parts";
import { cart } from "@/lib/cart-store";
import { getPublicCatalogueProducts } from "@/lib/catalog.functions";
import { getMyOrders } from "@/lib/members.functions";

const STEPS = [["paid", "Paid"], ["in_atelier", "Being made"], ["made", "Made"], ["verified", "Checked"], ["dispatched", "On its way"], ["delivered", "With you"]] as const;

export function MyOrdersPanel({ token }: { token: string }) {
  const load = useServerFn(getMyOrders);
  const catalogue = useServerFn(getPublicCatalogueProducts);
  const [orders, setOrders] = useState<any[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { if (token) load({ data: { token } }).then((r) => setOrders(r.orders)).catch((e) => setErr(problem(e))); }, [token]);

  const again = async (o: any) => {
    const { products } = await catalogue({ data: { token } });
    const here = (o.items as any[]).filter((i) => products.some((p: any) => p.slug === i.slug && p.colorways.some((c: any) => c.name === i.color)));
    if (!here.length) throw new Error("These pieces are not on release now. Editions are fixed, so they may never return.");
    for (const i of here) cart.add({ slug: i.slug, size: i.size, color: i.color, qty: i.qty });
    return here.length === o.items.length ? "In your bag, in your saved size." : "What is still on release is in your bag.";
  };

  return (
    <div className="reg">
      <header className="panel-head"><h2>My orders</h2></header>
      {err && <p role="alert" className="card">{err}</p>}
      {!orders && !err && <p aria-busy="true">Opening your orders…</p>}
      {orders?.length === 0 && <div className="card"><h3>No orders yet</h3><p className="soft">Orders you place while signed in appear here.</p></div>}
      <div className="orders">{orders?.map((o) => {
        const at = STEPS.findIndex(([k]) => k === o.status);
        return (
          <article key={o.id} className="card order">
            <div className="order-top"><h3>Order {String(o.receipt_no).padStart(6, "0")}</h3><p className="num">{new Intl.NumberFormat("en-NG", { style: "currency", currency: o.currency ?? "NGN" }).format(Number(o.total_amount))}</p></div>
            <p className="soft">{fmtDay(o.created_at)}</p>
            {o.status === "review" ? <p>KORE is checking this payment. You do not need to pay again.</p> : (
              <ol className="track" aria-label={`Step ${at + 1} of ${STEPS.length}: ${STEPS[at]?.[1] ?? o.status}`}>{STEPS.map(([k, label], i) => <li key={k} data-done={i <= at || undefined} aria-current={i === at ? "step" : undefined}>{label}</li>)}</ol>
            )}
            {o.courier && <p>{o.courier}{o.tracking ? <>, tracking <span className="mono">{o.tracking}</span></> : ""}</p>}
            <ul>{(o.items as any[]).map((i, k) => <li key={k}>{i.slug}, {i.color}, {i.size}{i.qty > 1 ? `, ${i.qty} pieces` : ""}</li>)}</ul>
            {o.member_pieces?.length > 0 && <p>Your {o.member_pieces.length === 1 ? "number" : "numbers"}: {o.member_pieces.map((p: any) => `${p.edition_number} of ${p.edition_total}`).join(", ")}</p>}
            {o.fit_version && <p className="soft">Made to version {o.fit_version} of your measurements.</p>}
            {o.status !== "review" && <div className="row-btns">
              <Link to="/paper/$kind/$id" params={{ kind: "receipt", id: o.id }} className="btn ghost">Receipt</Link>
              <Act ghost label="Order again" onSubmit={() => again(o)} />
            </div>}
          </article>
        );
      })}</div>
    </div>
  );
}
