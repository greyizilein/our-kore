import { audit, db, must } from "@/lib/members.server";
import { tell } from "@/lib/messages.server";
import { isAdmin, requireUser } from "@/lib/registry.server";

export async function requireAdminUser(token: string) {
  const u = await requireUser(token);
  if (!(await isAdmin(u.id, u.email))) throw new Error("Forbidden");
  return u;
}

const STAGES = ["assigned", "in_atelier", "made", "verified", "dispatched", "owned"];
const ORDER_STATUS: Record<string, string> = {
  assigned: "paid", in_atelier: "in_atelier", made: "made", verified: "verified", dispatched: "dispatched", owned: "delivered",
};
const NEWS: Record<string, [string, string]> = {
  in_atelier: ["Your piece is being made", "The atelier has started on your order."],
  made: ["Your piece is made", "It is made and now goes through KORE's checks."],
  verified: ["Your piece passed its checks", "It has been checked and sealed, and leaves soon."],
  dispatched: ["Your piece is on its way", "Your order has left the house."],
  delivered: ["Your piece is with you", "Welcome. Open My space to see it in your passport."],
};

/** An order is as far along as its slowest piece. Its customer hears once per step. */
export async function syncOrders(orderIds: (string | null)[], actor: string) {
  for (const id of new Set(orderIds.filter(Boolean) as string[])) {
    const { data: pieces } = await db().from("member_pieces").select("status").eq("order_id", id);
    const at = Math.min(...(pieces ?? []).map((p: { status: string }) => (STAGES.includes(p.status) ? STAGES.indexOf(p.status) : STAGES.length - 1)));
    if (!Number.isFinite(at)) continue;
    const status = ORDER_STATUS[STAGES[at]];
    const { data: o } = await db().from("orders").select("id, status, stage_at, user_id, customer_email, address_json, courier, tracking").eq("id", id).maybeSingle();
    if (!o || o.status === status || o.status === "review") continue;
    must(await db().from("orders").update({ status, stage_at: { ...(o.stage_at ?? {}), [status]: new Date().toISOString() } }).eq("id", id));
    await audit(actor, "order.moved", id, { from: o.status, to: status });
    const news = NEWS[status];
    if (news) {
      const track = status === "dispatched" && o.courier ? ` ${o.courier}${o.tracking ? `, tracking ${o.tracking}` : ""}.` : "";
      await tell({ userId: o.user_id, email: o.customer_email, phone: o.address_json?.phone || null }, news[0], news[1] + track, `order:${id}:${status}`);
    }
  }
}
