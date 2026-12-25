import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { SiteShell } from "@/components/chrome/site-shell";
import { Act, problem } from "@/components/registry/parts";
import { confirmPhoneLink, readPhoneLink } from "@/lib/members.functions";

// Opened from the mail the house gets. Confirming takes a press, so that a mail
// scanner opening the link cannot confirm anything by itself.
export const Route = createFileRoute("/confirm-phone")({
  component: Page,
  head: () => ({ meta: [{ title: "Confirm a phone | KORE" }, { name: "robots", content: "noindex" }, { name: "referrer", content: "no-referrer" }] }),
});

function Page() {
  const read = useServerFn(readPhoneLink), confirm = useServerFn(confirmPhoneLink);
  const [d, setD] = useState<Awaited<ReturnType<typeof readPhoneLink>> | undefined>();
  const [link, setLink] = useState("");
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const l = window.location.hash.slice(1);
    setLink(l);
    read({ data: { link: l } }).then(setD).catch((e) => setErr(problem(e)));
  }, []);

  return (
    <SiteShell><div className="reg"><section><div className="wrap narrow">
      {err ? <p role="alert" className="card">{err}</p>
        : d === undefined ? <p role="status">Opening…</p>
        : done ? <><h1>Phone confirmed</h1><p className="lede">{d!.phone}</p></>
        : !d ? <><h1>Nothing to confirm</h1><p className="lede">This link has already been used, or its code has run out.</p></>
        : <><h1>{d.name ?? "Customer"}</h1><p className="lede">{d.phone}</p><p className="mono">{d.koreId}</p>
            <Act label="Confirm" onSubmit={async () => { await confirm({ data: { link } }); setDone(true); }} /></>}
    </div></section></div></SiteShell>
  );
}
