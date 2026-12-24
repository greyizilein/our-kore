import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useState } from "react";
import { ColourPicker } from "@/components/registry/colour";
import { IdCard } from "@/components/registry/id-card";
import { saveBlob } from "@/components/registry/keepsake";
import { detailsOf, faceOf, type MyCard as Card } from "@/components/registry/card-face";
import { Act, Field, fmtDay, fmtTime, problem, useFresh } from "@/components/registry/parts";
import { supabase } from "@/integrations/kore-supabase/client";
import { uploadAvatar } from "@/lib/admin.functions";
import { forgetLock, removeUnlock } from "@/lib/unlock";
import {
  closeAccount, confirmPhone, exportMe, getMyCard, replaceCard, setDetails, setPin, setUsername, setVisibility, signOutEverywhere, signOutPhone, startPhone,
} from "@/lib/members.functions";

/** The KORE card: who you are to the house, and the key to your space. */
export function MyCardPanel({ token }: { token: string }) {
  const navigate = useNavigate();
  const load = useServerFn(getMyCard);
  const saveName = useServerFn(setUsername), show = useServerFn(setVisibility), start = useServerFn(startPhone), confirm = useServerFn(confirmPhone);
  const pinFn = useServerFn(setPin), replace = useServerFn(replaceCard), outOne = useServerFn(signOutPhone), outAll = useServerFn(signOutEverywhere);
  const details = useServerFn(setDetails), photo = useServerFn(uploadAvatar);
  const download = useServerFn(exportMe), close = useServerFn(closeAccount);
  const { run, dialog } = useFresh();
  const [c, setC] = useState<Card | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [ask, setAsk] = useState<Awaited<ReturnType<typeof startPhone>> | null>(null);
  const [code, setCode] = useState("");
  const [pin, setPinText] = useState("");
  const [bye, setBye] = useState("");
  const [full, setFull] = useState("");
  const [born, setBorn] = useState(""), [sex, setSex] = useState(""), [city, setCity] = useState("");
  const [codes, setCodes] = useState<{ serial: string; code: string }[] | null>(null);

  const refresh = useCallback(() => {
    if (!token) return;
    load({ data: { token } }).then((d) => { setC(d); setName(d.username ?? ""); setFull(d.name ?? ""); setPhone(d.phone ?? ""); setBorn(d.dateOfBirth ?? ""); setSex(d.sex ?? ""); setCity(d.city ?? ""); setErr(null); }).catch((e) => setErr(problem(e)));
  }, [token]);
  useEffect(refresh, [refresh]);
  const [photoNote, setPhotoNote] = useState("");
  const addPhoto = async (file: File) => {
    setPhotoNote("Uploading…");
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      let binary = "";
      for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
      await photo({ data: { token, filename: file.name, data_base64: btoa(binary), content_type: file.type } });
      setPhotoNote("Your photo is on your card.");
      refresh();
    } catch (e) { setPhotoNote(problem(e)); }
  };
  const leave = async () => { await supabase.auth.signOut({ scope: "local" }); navigate({ to: "/" }); };

  if (codes) {
    return (
      <div className="reg"><h2>Your account is closed</h2>
        {codes.length > 0 && <><p className="lede">Your name is gone from your pieces. Each has a new private code: whoever holds the piece can use it to register it again. Write these down now, they are not shown twice.</p>
          <ul className="owners">{codes.map((x) => <li key={x.serial}><b className="mono">{x.serial}</b><span className="mono">{x.code}</span></li>)}</ul></>}
        <div className="row-btns"><button className="btn" onClick={leave}>Finish</button></div></div>
    );
  }
  if (err) return <div className="reg"><p role="alert" className="card">{err}</p></div>;
  if (!c) return <div className="reg"><p aria-busy="true">Opening your card…</p></div>;

  return (
    <div className="reg">
      {dialog}
      <header className="panel-head"><div><h2>My ID card</h2></div></header>

      <IdCard details={detailsOf(c)} face={faceOf(c)} />

      <Missing c={c} />

      <ColourPicker token={token} value={c.colour} onChange={(colour) => setC({ ...c, colour })} />

      <div className="rows">
        <Row title="Your details" now={c.name ?? "Add your name"} open={!c.name || !c.avatar || !c.dateOfBirth}>
          <p className="soft">These are printed on your card. Your size comes from <Link to="/dashboard" search={{ panel: "fit" }} className="link">Fit Studio</Link>.</p>
          <Field label={c.avatar ? "Change your photo" : "Your photo"} hint="A clear picture of your face. JPG, PNG or WebP.">{(id) => <input id={id} type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => { const f = e.target.files?.[0]; if (f) addPhoto(f); e.target.value = ""; }} />}</Field>
          {photoNote && <p role="status">{photoNote}</p>}
          <Act label="Save" onSubmit={async () => { await details({ data: { token, name: full, dateOfBirth: born, sex, city } }); refresh(); return "Saved. Your card is updated."; }}>
            <Field label="Full name">{(id) => <input id={id} required value={full} minLength={2} maxLength={60} autoComplete="name" onChange={(e) => setFull(e.target.value)} />}</Field>
            <Field label="Date of birth">{(id) => <input id={id} type="date" value={born} autoComplete="bday" onChange={(e) => setBorn(e.target.value)} />}</Field>
            <Field label="Sex">{(id) => <select id={id} value={sex} onChange={(e) => setSex(e.target.value)}><option value="">Leave empty</option><option>Female</option><option>Male</option></select>}</Field>
            <Field label="City">{(id) => <input id={id} value={city} maxLength={40} autoComplete="address-level2" onChange={(e) => setCity(e.target.value)} />}</Field>
          </Act>
        </Row>
        <Row title="Username" now={c.username ? `@${c.username}` : "Not chosen"}>
          {c.renameAfter ? <p className="soft">You can change it again on {fmtDay(c.renameAfter)}.</p> : (
            <Act label="Save" onSubmit={async () => { await saveName({ data: { token, username: name } }); refresh(); return "Saved."; }}>
              <Field label="Username" hint="Only one person can have it. It can change once every 30 days.">{(id) => <input id={id} required value={name} autoComplete="off" onChange={(e) => setName(e.target.value)} />}</Field>
            </Act>
          )}
        </Row>
        <Row title="What strangers see" now={c.showPublic ? "Your picture and username" : "Nothing about you"}>
          <p className="soft">When someone scans your piece they always see that it is genuine, its number and its status. You choose if they also see your picture and username. Your card always shows the name and picture printed on it. Contacts, sizes and prices are never shown.</p>
          <Act label={c.showPublic ? "Hide me" : "Show my picture and username"} onSubmit={async () => { await show({ data: { token, show: !c.showPublic } }); refresh(); }} />
          {!c.username && <p className="soft">Choose a username first, or nothing is shown.</p>}
        </Row>
        <Row title="Email" now={c.emailConfirmed ? "Confirmed" : "Not confirmed"}>
          <p className="soft">{c.email}</p>
          {!c.emailConfirmed && <Act label="Send the link again" onSubmit={async () => { const { error } = await supabase.auth.resend({ type: "signup", email: c.email! }); if (error) throw error; return "Sent. Check your inbox."; }} />}
        </Row>
        <Row title="Phone" now={c.phoneConfirmed ? `${c.phone}, confirmed` : "Not confirmed"} open={!c.phoneConfirmed}>
          <p className="soft">Needed before you can pass on or receive a piece.</p>
          <Act label={c.phoneConfirmed ? "Change number" : "Confirm this number"} ghost={!!ask} onSubmit={async () => { setAsk(await run((t) => start({ data: { token: t, phone } }))); }}>
            <Field label="Phone number">{(id) => <input id={id} type="tel" required value={phone} autoComplete="tel" placeholder="+234 801 234 5678" onChange={(e) => setPhone(e.target.value)} />}</Field>
          </Act>
          {ask?.mode === "sent" && <Act label="Confirm" onSubmit={async () => { await confirm({ data: { token, code } }); setAsk(null); refresh(); }}>
            <Field label={`Code sent to ${ask.phone} on WhatsApp`}>{(id) => <input id={id} className="mono" inputMode="numeric" maxLength={6} required autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} />}</Field></Act>}
          {ask?.mode === "desk" && <div role="status"><p>Send this from {ask.phone} on WhatsApp. KORE sees that it came from your number and confirms it, usually the same day.</p><p className="mono live-digits">{ask.code}</p><a className="btn" href={ask.link} target="_blank" rel="noreferrer">Open WhatsApp</a></div>}
        </Row>
        <Row title="Card PIN" now={c.hasPin ? "Set" : "Not set"} open={!c.hasPin}>
          <p className="soft">Asked once on each new phone that scans your card. A new PIN signs out phones the card opened.</p>
          <Act label={c.hasPin ? "Change PIN" : "Set PIN"} onSubmit={async () => { await run((t) => pinFn({ data: { token: t, pin } })); setPinText(""); refresh(); return "Saved."; }}>
            <Field label="6 digits">{(id) => <input id={id} className="mono" type="password" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required autoComplete="off" value={pin} onChange={(e) => setPinText(e.target.value.replace(/\D/g, ""))} />}</Field>
          </Act>
        </Row>
        <Row title="Lost card" now={`Card ${c.cardVersion}`}>
          <p className="soft">The old card stops at once, everywhere. Your KORE ID stays the same.</p>
          <Act label="Cancel it and make a new one" onSubmit={async () => { await run((t) => replace({ data: { token: t } })); refresh(); return "Your new card is above."; }} />
        </Row>
        <Row title="Phones your card opened" now={c.devices.length ? String(c.devices.length) : "None"}>
          <ul className="owners">{c.devices.map((d) => <li key={d.id}><b>{d.label}</b><span className="soft">Last used {fmtTime(d.last_seen_at)}</span><Act ghost label="Sign out" onSubmit={async () => { await outOne({ data: { token, deviceId: d.id } }); refresh(); }} /></li>)}</ul>
          <Act label="Sign out everywhere" onSubmit={async () => { await removeUnlock(); await outAll({ data: { token } }); await leave(); }} />
        </Row>
        <Row title="Your data" now="Download or delete">
          <Act ghost label="Download everything KORE holds about you" onSubmit={async () => { const r = await run((t) => download({ data: { token: t } })); saveBlob(new Blob([r.file], { type: "application/json" }), "KORE-my-data.json"); return "Downloaded."; }} />
          <p className="soft">Closing your account deletes your details for good. Your pieces keep their number and history, with no name on them, and KORE keeps payment records without your name.</p>
          <Act ghost label="Close my account" onSubmit={async () => { const r = await run((t) => close({ data: { token: t, koreId: bye } })); forgetLock(); setCodes(r.codes); }}>
            <Field label="Type your KORE ID to close your account">{(id) => <input id={id} className="mono" required autoComplete="off" value={bye} onChange={(e) => setBye(e.target.value)} />}</Field>
          </Act>
        </Row>
      </div>
    </div>
  );
}

/** What is still blank on the card, and where each is filled in. */
function Missing({ c }: { c: Card }) {
  const left = [
    !c.name && "name", !c.avatar && "photo", !c.dateOfBirth && "date of birth", !c.sex && "sex", !c.city && "city",
  ].filter(Boolean);
  if (!left.length && c.size && c.hasPin) return null;
  return (
    <ul className="card" aria-label="Still to fill in">
      {left.length > 0 && <li>Add your {left.join(", ")} under Your details.</li>}
      {!c.size && <li>Your size is blank until you save it in <Link to="/dashboard" search={{ panel: "fit" }} className="link">Fit Studio</Link>.</li>}
      {!c.hasPin && <li>Your card has no sign-in code until you set a Card PIN below.</li>}
    </ul>
  );
}

function Row({ title, now, open, children }: { title: string; now: string; open?: boolean; children: React.ReactNode }) {
  return <details className="row-item" open={open}><summary><b>{title}</b><span>{now}</span></summary><div>{children}</div></details>;
}
