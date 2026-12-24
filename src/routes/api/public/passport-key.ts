import { createFileRoute } from "@tanstack/react-router";
import { passportReady, publicKey } from "@/lib/passport.server";

/** The public half of KORE's signature. Anyone can use it to check a passport themselves. */
export const Route = createFileRoute("/api/public/passport-key")({
  server: {
    handlers: {
      GET: async () => {
        if (!passportReady()) return Response.json({ keys: [] }, { status: 503 });
        const key = publicKey();
        return Response.json({ keys: [{ ...key, alg: "ES256", use: "sig" }] }, { headers: { "Cache-Control": "public, max-age=3600", "Access-Control-Allow-Origin": "*" } });
      },
    },
  },
});
