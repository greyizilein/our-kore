import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useState } from "react";
import { Act, Field, fmtDay, problem } from "@/components/registry/parts";
import { FIT_FIELDS, type Fit } from "@/lib/fit";
import { getMyFit, saveMyFit } from "@/lib/members.functions";

const EMPTY: Fit = { size: "M", chest: null, waist: null, hips: null, inseam: null, shoulder: null, height: null, notes: "" };

export function MyFitPanel({ token }: { token: string }) {
  const load = useServerFn(getMyFit), save = useServerFn(saveMyFit);
  const [fit, setFit] = useState<Fit>(EMPTY);
  const [versions, setVersions] = useState<Awaited<ReturnType<typeof getMyFit>>["versions"]>([]);
  const [warn, setWarn] = useState<string[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const refresh = useCallback((fill: boolean) => {
    if (token) load({ data: { token } }).then((r) => { setVersions(r.versions); if (fill && r.versions[0]) setFit(r.versions[0].fit); }).catch((e) => setErr(problem(e)));
  }, [token]);
  useEffect(() => refresh(true), [refresh]);
  return (
    <div className="reg">
      <header className="panel-head"><div><h2>Your measurements</h2><p className="lede">Stored for every order. Update anytime, and we use the latest version.</p></div></header>
      {err && <p role="alert" className="card">{err}</p>}
      <Act label="Save measurements" onSubmit={async () => {
        const r = await save({ data: { token, fit } });
        setWarn(r.warnings); refresh(false);
        return `Saved as version ${r.version}.`;
      }}>
        <div className="fit-grid">
          <Field label="Standard size">{(id) => <select id={id} value={fit.size} onChange={(e) => setFit({ ...fit, size: e.target.value })}>{["XS", "S", "M", "L", "XL", "XXL"].map((s) => <option key={s}>{s}</option>)}</select>}</Field>
          {FIT_FIELDS.map((f) => <Field key={f.key} label={`${f.label} (cm)`}>{(id) => <input id={id} type="number" step="0.1" min="1" max="300" inputMode="decimal" value={fit[f.key] ?? ""} onChange={(e) => setFit({ ...fit, [f.key]: e.target.value === "" ? null : Number(e.target.value) })} />}</Field>)}
        </div>
        <Field label="Fit preferences">{(id) => <textarea id={id} rows={3} placeholder="e.g. relaxed shoulder, longer hem, slim through torso..." value={fit.notes} onChange={(e) => setFit({ ...fit, notes: e.target.value })} />}</Field>
      </Act>
      {warn.length > 0 && <div role="status" className="card"><h3>Please check these</h3><ul>{warn.map((w) => <li key={w}>{w}</li>)}</ul><p className="soft">If they are right, leave them. KORE will ask you before anything is cut.</p></div>}
      {versions.length > 0 && <><h3 className="gap">Earlier versions</h3><ul className="owners">{versions.map((v) => <li key={v.version}><b>Version {v.version}</b><span className="soft">{fmtDay(v.created_at)}</span><button type="button" className="link" onClick={() => { setFit(v.fit); setWarn([]); }}>Use these numbers</button></li>)}</ul></>}
    </div>
  );
}
