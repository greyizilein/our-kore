import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useState } from "react";
import { Act, Face, Field, fmtDay, fmtTime, naira, problem } from "@/components/registry/parts";
import { FIT_FIELDS } from "@/lib/fit";
import { adminConfirmPhone } from "@/lib/members.functions";
import { adminCheckTag, adminStartInheritance, STATUS_LABEL, type PieceStatus } from "@/lib/registry.functions";
import {
  deskCloseFlag, deskCustomer, deskDecideRequest, deskHoldMember, deskNewCard, deskHoldPiece, deskHome, deskLog, deskMarkSent, deskMessages, deskPiece, deskReleaseMode, deskSealAll, deskSearch,
  deskSendWaiting, deskSettleOrder, deskShipping,
} from "@/lib/desk.functions";

/** Loads something for the desk and reloads it after each action. */
function useDesk<T>(go: () => Promise<T>, on: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const refresh = useCallback(() => { go().then((d) => { setData(d); setErr(null); }).catch((e) => setErr(problem(e))); }, on);
  useEffect(refresh, [refresh]);
  return { data, err, refresh };
}
/** "transfer.approved" reads as "transfer approved". */
const plain = (a: string) => a.replace(/[._]/g, " ");
const no = (n: number) => String(n).padStart(6, "0");
const money = (o: any) => new Intl.NumberFormat("en-NG", { style: "currency", currency: o.currency ?? "NGN" }).format(Number(o.total_amount));

export function DeskHome({ token }: { token: string }) {
  const load = useServerFn(deskHome), close = useServerFn(deskCloseFlag), settle = useServerFn(deskSettleOrder), mode = useServerFn(deskReleaseMode), decide = useServerFn(deskDecideRequest);
  const confirm = useServerFn(adminConfirmPhone), sealAll = useServerFn(deskSealAll);
  const { data: d, err, refresh } = useDesk(() => load({ data: { token } }), [token]);
  if (err) return <p role="alert" className="card">{err}</p>;
  if (!d) return <p aria-busy="true">Opening the desk…</p>;
  const missing = d.setup.filter((s) => !s.ok);
  return (
    <div className="split">
      <div className="stack">
        <h2>Needs you</h2>
        {d.flags.length === 0 && d.orders.length === 0 && <p className="card">Nothing is waiting.</p>}
        {d.orders.map((o) => (
          <div key={o.id} className="card" data-act>
            <h3>Order {no(o.receipt_no)}: {o.status === "review" ? "payment does not match" : "no number yet"}</h3>
            <p>{money(o)} from {o.customer_email ?? "unknown"}, reference <span className="mono">{o.payment_ref}</span>. {o.registry_note}</p>
            <Act label={o.status === "review" ? "I checked it, accept this payment" : "Assign numbers now"} onSubmit={async () => {
              if (o.status === "review" && !window.confirm("Accept this payment and give the order its numbers?")) return;
              await settle({ data: { token, id: o.id, accept: o.status === "review" } }); refresh();
            }} />
          </div>
        ))}
        {d.flags.map((f) => (
          <div key={f.id} className="card" data-act={f.severity === "act" || undefined}>
            <h3>{f.title}</h3><p>{f.detail}</p>
            <p className="soft">{fmtTime(f.last_at)}{f.hits > 1 ? `, ${f.hits} times` : ""}</p>
            <Act ghost label="Done" onSubmit={async () => { await close({ data: { token, id: f.id } }); refresh(); }} />
          </div>
        ))}
      </div>
      <div className="stack">
        <h2>Phones to confirm</h2>
        {d.phones.length === 0 && <p className="card">None waiting.</p>}
        {d.phones.map((p) => (
          <div key={p.userId} className="card"><h3>{p.who ?? "Customer"} <span className="mono">{p.koreId}</span></h3>
            <p className="soft">Confirm once WhatsApp shows their code from <b>{p.phone}</b>.</p>
            <Act label="Confirm" onSubmit={async () => { await confirm({ data: { token, userId: p.userId } }); refresh(); }} />
          </div>
        ))}
        <h2>Requests</h2>
        <div className="card">
          <p><b>{d.invite ? "Pieces go by invitation." : "Pieces are sold openly."}</b> <span className="soft">{d.invite ? "Customers ask, and only people you invite can pay." : "Anyone can buy a piece on release. Switch on invitations to decide who gets one."}</span></p>
          <Act ghost label={d.invite ? "Sell openly" : "Switch to invitations"} onSubmit={async () => { await mode({ data: { token, invite: !d.invite } }); refresh(); }} />
        </div>
        {d.requests.map((r) => (
          <div key={r.id} className="card"><h3>{r.who ?? "Customer"} <span className="mono">{r.koreId}</span></h3>
            <p>{r.product_slug}, {r.colorway}{r.tier ? `. ${r.tier} member` : ""}. {r.note}</p>
            {r.status === "invited" ? <p className="soft">Invited until {fmtDay(r.invited_until)}.</p> : <div className="row-btns">
              <Act label="Invite for 3 days" onSubmit={async () => { await decide({ data: { token, id: r.id, invite: true, days: 3 } }); refresh(); }} />
              <Act ghost label="Not this time" onSubmit={async () => { await decide({ data: { token, id: r.id, invite: false } }); refresh(); }} />
            </div>}
          </div>
        ))}
        <h2>Set-up</h2>
        <div className="card"><ul className="setup">{d.setup.map((s) => <li key={s.name} data-ok={s.ok || undefined}><b>{s.name}</b><span>{s.ok ? "On" : "Off"}</span>{!s.ok && <p className="soft">{s.help}</p>}</li>)}</ul>
          {!missing.some((s) => s.name === "Passport secret") && <Act ghost label="Sign pieces that have no signature yet" onSubmit={async () => { const r = await sealAll({ data: { token } }); return r.signed ? `${r.signed} signed.` : "Every piece is already signed."; }} />}
        </div>
      </div>
    </div>
  );
}

export function DeskCustomers({ token }: { token: string }) {
  const find = useServerFn(deskSearch);
  const [q, setQ] = useState("");
  const [r, setR] = useState<Awaited<ReturnType<typeof deskSearch>> | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  if (open) return <Customer token={token} id={open} back={() => setOpen(null)} />;
  return (
    <div className="stack">
      <Act label="Search" onSubmit={async () => setR(await find({ data: { token, q } }))}>
        <Field label="Who bought what" hint="Name, email, phone, KORE ID, username, piece number, receipt or payment reference.">{(id) => <input id={id} type="search" required minLength={2} value={q} onChange={(e) => setQ(e.target.value)} />}</Field>
      </Act>
      {r && r.people.length === 0 && r.orders.length === 0 && <p className="card">No one matches.</p>}
      {r?.people.map((p) => (
        <button key={p.id} className="card person" onClick={() => setOpen(p.id)}><Face src={p.avatar} name={p.name} size={44} />
          <span><b>{p.name ?? p.email}</b>{p.username ? ` @${p.username}` : ""}<br /><span className="mono">{p.koreId}</span></span><span className="num">{p.pieces} piece{p.pieces === 1 ? "" : "s"}{p.state === "frozen" ? ", on hold" : ""}</span></button>
      ))}
      {r && r.orders.length > 0 && <h3 className="gap">Orders</h3>}
      {r?.orders.map((o) => <OrderLine key={o.id} o={o} />)}
    </div>
  );
}

function OrderLine({ o }: { o: any }) {
  return (
    <div className="card"><p><b>Order {no(o.receipt_no)}</b>, {fmtDay(o.created_at)}, {money(o)}. {o.status.replace("_", " ")}.</p>
      <p>{(o.items ?? []).map((i: any) => `${i.slug}, ${i.color}, ${i.size}${i.qty > 1 ? ` x${i.qty}` : ""}`).join("; ")}</p>
      <p className="soft">{[o.customer_email, o.address_json?.full_name, o.address_json?.phone, o.address_json?.address, o.address_json?.city].filter(Boolean).join(", ")} {(o.member_pieces ?? []).map((p: any) => p.serial).join(", ")}</p></div>
  );
}

function Customer({ token, id, back }: { token: string; id: string; back: () => void }) {
  const load = useServerFn(deskCustomer), hold = useServerFn(deskHoldMember), newCard = useServerFn(deskNewCard);
  const { data: c, err, refresh } = useDesk(() => load({ data: { token, id } }), [token, id]);
  const [why, setWhy] = useState("");
  return (
    <div className="stack">
      <button className="link" onClick={back}>Back to search</button>
      {err && <p role="alert" className="card">{err}</p>}
      {c && (
        <div className="split">
          <div className="stack">
            <div className="person"><Face src={c.avatar} name={c.name} size={72} /><div><h2>{c.name ?? "No name"}</h2><p className="mono">{c.koreId}</p><p>{c.username ? `@${c.username}` : "No username"}{c.tier ? `, ${c.tier} member` : ""}</p></div></div>
            <p>{c.email}<br />{c.phone ?? "No phone"}{c.phone ? (c.phoneConfirmed ? ", confirmed" : ", not confirmed") : ""}<br />Since {fmtDay(c.since)}</p>
            <h3>Pieces</h3>
            {c.pieces.length === 0 && <p className="card">None.</p>}
            {c.pieces.map((p) => <DeskPiece key={p.id} p={p} token={token} onChange={refresh} />)}
            <h3>Orders</h3>
            {c.orders.length === 0 && <p className="card">None.</p>}
            {c.orders.map((o) => <OrderLine key={o.id} o={o} />)}
          </div>
          <div className="stack">
            <h3>Lost card</h3>
            <div className="card"><Act ghost label="Issue a new card" onSubmit={async () => { if (!window.confirm("Their old card will stop working. Issue a new one?")) return; const r = await newCard({ data: { token, id } }); refresh(); return `Card ${r.version} is ready in their My space. Their KORE ID stays the same.`; }} /></div>
            <h3>Measurements</h3>
            {c.fit[0] ? <div className="card"><p><b>Version {c.fit[0].version}</b>, {fmtDay(c.fit[0].created_at)}, size {c.fit[0].fit.size}</p>
              <p className="num">{FIT_FIELDS.map((f) => c.fit[0].fit[f.key] && `${f.label} ${c.fit[0].fit[f.key]}`).filter(Boolean).join(", ")}</p><p>{c.fit[0].fit.notes}</p>{c.fit[0].warnings.map((w: string) => <p key={w} className="err">{w}</p>)}</div> : <p className="card">None saved.</p>}
            <h3>{c.state === "frozen" ? "This account is on hold" : "Put on hold"}</h3>
            <div className="card"><Act label={c.state === "frozen" ? "Release account" : "Hold account"} onSubmit={async () => { await hold({ data: { token, id, hold: c.state !== "frozen", reason: why } }); setWhy(""); refresh(); }}>
              <Field label="Reason">{(x) => <input id={x} required value={why} onChange={(e) => setWhy(e.target.value)} />}</Field></Act></div>
            {c.phones.length > 0 && <><h3>Phones opened by card</h3><p className="card">{c.phones.map((p: any) => p.label).join(", ")}</p></>}
            <h3>Activity</h3>
            <ul className="log">{c.log.map((l: any, i: number) => <li key={i}><time>{fmtTime(l.at)}</time> {plain(l.action)}</li>)}</ul>
          </div>
        </div>
      )}
    </div>
  );
}

function DeskPiece({ p, token, onChange }: { p: any; token: string; onChange: () => void }) {
  const load = useServerFn(deskPiece), hold = useServerFn(deskHoldPiece), inherit = useServerFn(adminStartInheritance);
  const [d, setD] = useState<Awaited<ReturnType<typeof deskPiece>> | null>(null);
  const [why, setWhy] = useState(""), [to, setTo] = useState(p.piece_heirs?.heir_email ?? ""), [proof, setProof] = useState("");
  return (
    <details className="card" onToggle={(e) => { if ((e.target as HTMLDetailsElement).open && !d) load({ data: { token, id: p.id } }).then(setD).catch(() => {}); }}>
      <summary><b className="mono">{p.serial}</b> {STATUS_LABEL[p.status as PieceStatus]}{p.frozen_reason ? `, ${p.frozen_reason === "house" ? "on hold" : p.frozen_reason}` : ""}</summary>
      <div className="stack">
        <a className="link" href={`/p/${p.public_token}`} target="_blank" rel="noreferrer">Open its record</a>
        <h4>What it has sold for</h4>
        <ul className="log">{d?.owners.map((o, i) => <li key={i}><time>{fmtDay(o.from_at)}</time> {o.via}{o.price_ngn ? `, ${naira(o.price_ngn)}` : ""}, {o.kore_id ?? o.email ?? "no name"}</li>)}</ul>
        <h4>Recent scans</h4>
        <ul className="log">{d?.scans.length === 0 && <li>None.</li>}{d?.scans.map((s, i) => <li key={i}><time>{fmtTime(s.created_at)}</time> {s.is_owner ? "owner" : "someone else"}{s.live ? ", live code matched" : ""}{s.country ? `, ${s.country}` : ""}</li>)}</ul>
        <Act ghost label={p.frozen_reason ? "Release piece" : "Hold piece"} onSubmit={async () => { await hold({ data: { token, id: p.id, hold: !p.frozen_reason, reason: why } }); onChange(); }}>
          <Field label="Reason">{(x) => <input id={x} required value={why} onChange={(e) => setWhy(e.target.value)} />}</Field></Act>
        {p.status === "owned" && !p.frozen_reason && <Act ghost label="Start inheritance" onSubmit={async () => { await inherit({ data: { token, pieceId: p.id, to, note: proof } }); onChange(); }}>
          <p className="soft">Only when the owner has died. {p.piece_heirs ? `They named ${p.piece_heirs.heir_name}.` : "They named no one."} The heir accepts, then you approve.</p>
          <Field label="Heir's email or KORE ID">{(x) => <input id={x} required value={to} onChange={(e) => setTo(e.target.value)} />}</Field>
          <Field label="What proof did you see?">{(x) => <input id={x} required minLength={10} value={proof} onChange={(e) => setProof(e.target.value)} />}</Field></Act>}
      </div>
    </details>
  );
}

export function DeskPacking({ token }: { token: string }) {
  const check = useServerFn(adminCheckTag), ship = useServerFn(deskShipping);
  const [receipt, setReceipt] = useState(""), [scan, setScan] = useState(""), [courier, setCourier] = useState(""), [tracking, setTracking] = useState("");
  const [r, setR] = useState<Awaited<ReturnType<typeof adminCheckTag>> | null>(null);
  return (
    <div className="split">
      <div className="card"><h2>Check the tag</h2>
        <p className="soft">No piece can be marked as sent until its tag matches its order.</p>
        <Act label="Check" onSubmit={async () => { setR(null); setR(await check({ data: { token, receipt, scan } })); setScan(""); }}>
          <Field label="Receipt number">{(id) => <input id={id} required inputMode="numeric" value={receipt} onChange={(e) => setReceipt(e.target.value)} />}</Field>
          <Field label="Scan the tag" hint="A handheld scanner types here on its own. You can also type the serial.">{(id) => <input id={id} className="mono" required value={scan} onChange={(e) => setScan(e.target.value)} />}</Field>
        </Act>
        {r && <div role="status" className="pass-verdict" data-state={r.ok ? "ok" : "stop"}><h3>{r.ok ? `${r.serial} is right` : "Wrong piece. Do not send it."}</h3><p>{r.ok ? (r.left ? `${r.left} more to check in this order.` : "Every piece in this order is checked.") : `This order needs ${r.expected.join(", ") || "a number first"}.`}</p></div>}
      </div>
      <div className="card"><h2>Courier</h2>
        <Act label="Save" onSubmit={async () => { await ship({ data: { token, receipt, courier, tracking } }); return "Saved. The customer sees it once the piece is on its way."; }}>
          <Field label="Receipt number">{(id) => <input id={id} required inputMode="numeric" value={receipt} onChange={(e) => setReceipt(e.target.value)} />}</Field>
          <Field label="Courier">{(id) => <input id={id} required value={courier} onChange={(e) => setCourier(e.target.value)} />}</Field>
          <Field label="Tracking number">{(id) => <input id={id} value={tracking} onChange={(e) => setTracking(e.target.value)} />}</Field>
        </Act></div>
    </div>
  );
}

export function DeskMessages({ token }: { token: string }) {
  const load = useServerFn(deskMessages), send = useServerFn(deskSendWaiting), mark = useServerFn(deskMarkSent);
  const { data, err, refresh } = useDesk(() => load({ data: { token } }), [token]);
  return (
    <div className="stack">
      <p className="lede">Every message KORE owes a customer. Without a sending account they wait here, and you can send them yourself.</p>
      {err && <p role="alert" className="card">{err}</p>}
      <Act ghost label="Send everything waiting" onSubmit={async () => { const r = await send({ data: { token } }); refresh(); return r.sent ? `${r.sent} sent.` : "Nothing was sent. Connect a sending account first."; }} />
      {data?.messages.length === 0 && <p className="card">No messages yet.</p>}
      {data?.messages.map((m) => (
        <div key={m.id} className="card"><p><b>{m.subject}</b> to {m.recipient}</p><p className="pre">{m.body}</p>
          <p className="soft">{m.status === "sent" ? `Sent ${fmtTime(m.sent_at)}` : m.status === "failed" ? `Not sent: ${m.error}` : "Waiting"}</p>
          {m.status !== "sent" && <div className="row-btns">
            <a className="btn" target="_blank" rel="noreferrer" href={m.channel === "email" ? `mailto:${encodeURIComponent(m.recipient)}?subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(m.body)}` : `https://wa.me/${m.recipient.replace(/\D/g, "")}?text=${encodeURIComponent(m.body)}`}>{m.channel === "email" ? "Write the email" : "Open WhatsApp"}</a>
            <Act ghost label="I sent it" onSubmit={async () => { await mark({ data: { token, id: m.id } }); refresh(); }} />
          </div>}
        </div>
      ))}
    </div>
  );
}

export function DeskLog({ token }: { token: string }) {
  const load = useServerFn(deskLog);
  const [before, setBefore] = useState<number | undefined>();
  const { data, err } = useDesk(() => load({ data: { token, before } }), [token, before]);
  return (
    <div className="stack">
      {err && <p role="alert" className="card">{err}</p>}
      {data?.check && <p role="status" className="card">{data.check.ok ? `The log is whole. ${data.check.entries} entries, each locked to the one before.` : `The log was changed at entry ${data.check.broken_id}.`}</p>}
      <div className="scroll"><table><thead><tr><th>When</th><th>Who</th><th>What</th><th>About</th><th>Details</th></tr></thead><tbody>
        {data?.rows.map((r) => <tr key={r.id}><td className="num">{fmtTime(r.at)}</td><td>{r.actor}</td><td>{plain(r.action)}</td><td className="mono">{r.subject}</td><td>{Object.entries(r.detail ?? {}).map(([k, v]) => `${k}: ${v}`).join(", ")}</td></tr>)}
      </tbody></table></div>
      {data && data.rows.length === 100 && <button className="btn ghost" onClick={() => setBefore(data.rows[99].id)}>Older</button>}
    </div>
  );
}
