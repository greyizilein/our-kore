import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Act, Field } from "@/components/registry/parts";
import { askConcierge } from "@/lib/concierge.functions";

type Said = Awaited<ReturnType<typeof askConcierge>> & { q: string };
const START = ["Where is my order?", "What do I own?", "How do I pass a piece on?", "Is this piece genuine?", "What is my KORE ID?"];

/** Answers from the customer's own records, with a person one tap away. */
export function ConciergePanel({ token }: { token?: string }) {
  const ask = useServerFn(askConcierge);
  const [q, setQ] = useState("");
  const [said, setSaid] = useState<Said[]>([]);
  const send = async (question: string) => {
    const r = await ask({ data: { token: token ?? null, question } });
    setSaid((s) => [{ ...r, q: question }, ...s].slice(0, 20));
    setQ("");
  };
  return (
    <div className="reg">
      <header className="panel-head"><div><h2>Concierge</h2><p className="lede">Ask about your orders, your pieces or your account. Answers come from your KORE records.</p></div></header>
      <Act label="Ask" busyLabel="Looking" onSubmit={() => send(q)}>
        <Field label="Your question">{(id) => <input id={id} required maxLength={600} value={q} autoComplete="off" onChange={(e) => setQ(e.target.value)} />}</Field>
      </Act>
      {said.length === 0 && <div className="row-btns">{START.map((s) => <button key={s} type="button" className="btn ghost" onClick={() => setQ(s)}>{s}</button>)}</div>}
      <div className="said" aria-live="polite">{said.map((a, i) => (
        <article key={said.length - i} className="card">
          <h3>{a.q}</h3>
          <p>{a.answer}</p>
          {a.lines.length > 0 && <ul>{a.lines.map((l) => <li key={l}>{l}</li>)}</ul>}
          <div className="row-btns">
            {a.go.map((g) => g.to ? <Link key={g.label} to={g.to as "/verify"} className="btn">{g.label}</Link> : <Link key={g.label} to="/dashboard" search={{ panel: g.panel as "pieces" }} className="btn">{g.label}</Link>)}
            <a className="btn ghost" href={a.handoff} target="_blank" rel="noreferrer">Ask a person on WhatsApp</a>
          </div>
          {a.from === "ai" && <p className="soft">Written by AI from your records. It can be wrong, and it cannot change anything.</p>}
        </article>
      ))}</div>
    </div>
  );
}
