import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useState } from "react";
import { Act, Field, fmtDay } from "@/components/registry/parts";
import { useAuth } from "@/lib/auth/auth-context";
import { getReleaseMode, requestPiece } from "@/lib/members.functions";

type Ask = { colorway: string; status: string; invited_until: string | null };
export type InviteMode = { open: (colorway: string) => boolean; asks: Ask[]; refresh: () => void };

/** Null while pieces are sold openly, which is how the house starts. */
export function useInviteMode(slug: string): InviteMode | null {
  const load = useServerFn(getReleaseMode);
  const { session } = useAuth();
  const [asks, setAsks] = useState<Ask[] | null>(null);
  const refresh = useCallback(() => {
    load({ data: { token: session?.access_token ?? null, slug } }).then((r) => setAsks(r.mode === "invite" ? r.requests : null)).catch(() => setAsks(null));
  }, [slug, session?.user?.id]);
  useEffect(refresh, [refresh]);
  if (!asks) return null;
  return { asks, refresh, open: (c) => asks.some((a) => a.colorway === c && a.status === "invited" && (!a.invited_until || Date.parse(a.invited_until) > Date.now())) };
}

export function InviteOnly({ mode, slug, colorway }: { mode: InviteMode; slug: string; colorway: string }) {
  const { session } = useAuth();
  const ask = useServerFn(requestPiece);
  const [note, setNote] = useState("");
  const mine = mode.asks.find((a) => a.colorway === colorway);
  return (
    <div className="reg"><div className="card">
      <h3>You get it when the house gives it to you</h3>
      {!session ? <><p className="soft">Sign in to ask for this piece.</p><Link to="/login" search={{ redirect: `/product/${slug}`, mode: "signin" }} className="btn">Sign in</Link></>
      : mine?.status === "requested" ? <p role="status">The house has your request and will answer you.</p>
      : mine?.status === "invited" ? <p>Your invitation ended on {fmtDay(mine.invited_until!)}. Message the house to talk about it.</p>
      : mine?.status === "used" ? <p>You already have this one.</p>
      : mine ? <p>The house could not give you this piece this time.</p>
      : <Act label="Ask for this piece" onSubmit={async () => { await ask({ data: { token: session.access_token, slug, colorway, note } }); mode.refresh(); }}>
          <Field label="A line for the house">{(id) => <textarea id={id} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
        </Act>}
    </div></div>
  );
}
