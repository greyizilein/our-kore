import { createFileRoute } from "@tanstack/react-router";
import { createHmac, timingSafeEqual } from "crypto";
import { endMembership, settle } from "@/lib/payments.server";

// Paystack signs webhook bodies with HMAC-SHA512 of the raw body using your
// SECRET key. Header name: x-paystack-signature.
// Configure in Paystack Dashboard → Settings → Webhooks:
//   https://<your domain>/api/public/paystack-webhook

export const Route = createFileRoute("/api/public/paystack-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env.PAYSTACK_SECRET_KEY;
        if (!secret) return new Response("Misconfigured", { status: 500 });

        const signature = request.headers.get("x-paystack-signature") ?? "";
        const body = await request.text();
        const expected = createHmac("sha512", secret).update(body).digest("hex");
        if (signature.length !== expected.length || !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
          return new Response("Invalid signature", { status: 401 });
        }

        let payload: any;
        try { payload = JSON.parse(body); } catch { return new Response("Bad JSON", { status: 400 }); }
        const tx = payload?.data ?? {};
        try {
          if (payload?.event === "charge.success" && tx.reference) await settle(tx);
          if (payload?.event === "subscription.disable" || payload?.event === "subscription.not_renew") {
            await endMembership(tx.customer?.email ?? null, tx.metadata?.user_id ?? null);
          }
        } catch (e) {
          // Paystack tries again when it does not get a 200, so nothing is lost.
          console.error("[paystack]", e);
          return new Response("Try again", { status: 500 });
        }
        return new Response("ok", { status: 200 });
      },
    },
  },
});
