import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { absolute, PlainQR, problem } from "@/components/registry/parts";
import { getLiveCode } from "@/lib/registry.functions";

/** The owner's proof. It is replaced every 30 seconds, so a screenshot is worthless. */
export function LiveCode({ token, pieceId }: { token: string; pieceId: string }) {
  const load = useServerFn(getLiveCode);
  const [code, setCode] = useState<{ path: string; digits: string; until: number } | null>(null);
  const [left, setLeft] = useState(0);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let on = true;
    let timer: ReturnType<typeof setTimeout>;
    const next = async () => {
      try {
        const c = await load({ data: { token, pieceId } });
        if (!on) return;
        setErr(null);
        setCode({ path: c.path, digits: c.digits, until: Date.now() + c.leftMs });
        timer = setTimeout(next, c.leftMs + 150);
      } catch (e) {
        if (!on) return;
        setErr(problem(e)); setCode(null);
        timer = setTimeout(next, 5000);
      }
    };
    next();
    const tick = setInterval(() => setCode((c) => { setLeft(c ? Math.max(0, Math.ceil((c.until - Date.now()) / 1000)) : 0); return c; }), 250);
    return () => { on = false; clearTimeout(timer); clearInterval(tick); };
  }, [token, pieceId]);

  if (err) return <p role="alert" className="err">{err}</p>;
  if (!code) return <p>Making your code…</p>;
  return (
    <div className="live">
      <div className="live-qr"><PlainQR value={absolute(code.path)} label="Live QR code. It proves you are the owner for the next few seconds." /></div>
      <div>
        <p className="kicker">Live code</p>
        <p className="mono live-digits" aria-live="off">{code.digits.slice(0, 4)} {code.digits.slice(4)}</p>
        <div className="meter"><i style={{ width: `${(left / 30) * 100}%` }} /></div>
        <p className="soft num">New code in {left} s</p>
        <p className="soft">Let the other person scan this, or read them the digits for the "Check a piece" page. It only works while this screen is open.</p>
      </div>
    </div>
  );
}
