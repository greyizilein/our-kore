import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { SiteShell } from "@/components/chrome/site-shell";
import { Act, Field, problem } from "@/components/registry/parts";
import { supabase } from "@/integrations/kore-supabase/client";
import { openWithCard } from "@/lib/members.functions";

export const Route = createFileRoute("/in")({
  component: Page,
  head: () => ({ meta: [{ title: "Open my space | KORE" }, { name: "robots", content: "noindex" }, { name: "referrer", content: "no-referrer" }] }),
});

type Step = "reading" | "pin" | "invalid" | "hold" | "setup" | "error";

function Page() {
  const open = useServerFn(openWithCard);
  const navigate = useNavigate();
  const card = useRef<{ koreId: string; key: string } | null>(null);
  const [step, setStep] = useState<Step>("reading");
  const [msg, setMsg] = useState("");
  const [pin, setPin] = useState("");

  const attempt = async (code?: string) => {
    const r = await open({ data: { ...card.current!, pin: code } });
    if (r.step === "open") {
      const { error } = await supabase.auth.setSession({ access_token: r.access_token, refresh_token: r.refresh_token });
      if (error) throw error;
      navigate({ to: "/dashboard", search: { panel: "pieces" }, replace: true });
      return;
    }
    if (r.step === "wrong") { setPin(""); throw new Error("That PIN is not right."); }
    setStep(r.step);
  };

  useEffect(() => {
    // The key travels after the #, which browsers never send to any server. It
    // is taken out of the address as soon as it is read.
    const [koreId, key] = window.location.hash.slice(1).split(".");
    if (koreId && key) {
      card.current = { koreId, key };
      window.history.replaceState(null, "", "/in");
    }
    if (!card.current) { setStep("invalid"); return; }
    attempt().catch((e) => { setMsg(problem(e)); setStep("error"); });
  }, []);

  const words: Record<Exclude<Step, "pin">, [string, string]> = {
    reading: ["Opening your space…", ""],
    invalid: ["This card no longer opens a space", "It may have been replaced. Sign in to see your current card."],
    hold: ["This account is on hold", "Message KORE to sort it out."],
    setup: ["Sign in once first", "This card needs a PIN before it can open your space. Sign in, open My ID card and set one."],
    error: ["That did not work", msg],
  };
  return (
    <SiteShell><div className="reg"><section><div className="wrap narrow">
      {step === "pin" ? (
        <>
          <h1>Enter your PIN</h1>
          <p className="lede">This phone is new to your card. Enter your 6 digits once and it will be remembered for 90 days.</p>
          <div className="pin"><Act label="Open my space" busyLabel="Opening" onSubmit={() => attempt(pin)}>
            <Field label="6-digit PIN">{(id) => <input id={id} className="mono" type="password" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required autoFocus autoComplete="off" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} />}</Field>
          </Act></div>
          <p><Link to="/login" search={{ redirect: "/dashboard", mode: "signin" }} className="link">Sign in with your password instead</Link></p>
        </>
      ) : (
        <div role="status">
          <h1>{words[step][0]}</h1>
          <p className="lede">{words[step][1]}</p>
          {step !== "reading" && <div className="row-btns"><Link to="/login" search={{ redirect: "/dashboard", mode: "signin" }} className="btn">Sign in</Link></div>}
        </div>
      )}
    </div></section></div></SiteShell>
  );
}
