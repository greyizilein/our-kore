import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { SiteShell } from "@/components/chrome/site-shell";
import { PageHero } from "@/components/chrome/page-hero";
import { Plates } from "@/components/house/plates";
import { usePageText } from "@/lib/cms/page-content";

export const Route = createFileRoute("/manifesto")({
  component: Page,
  head: () => ({
    meta: [
      { title: "Manifesto | KORE" },
      { name: "description", content: "Five principles. One garment at a time." },
    ],
  }),
});

const TENETS = [
  { n: "I", t: "Less, is more", b: "We release outfits in collections with minimal choice variants. All are engineered to last, stubbornly." },
  { n: "II", t: "Your body is the standard", b: "Every cut is precise and made to order. It fits. It's balanced. It feels so... so... very cool." },
  { n: "III", t: "Real Material Intelligence", b: "Long-staple fibres, mineral dyes, parts that patinas. The customer is the brand. The name is our business." },
  { n: "IV", t: "Transparent Processes", b: "We favour new artists, a few named ateliers, and provide you full traceability from fibre to finish." },
  { n: "V", t: "Repair, don't replace", b: "Lifetime mending. We don't restock, we re-create. A KORE damaged product returns home." },
];

// Stock portraits. Never caption them as KORE owners, makers or models.
const FACES = [
  { img: "face-01", alt: "Portrait of a woman with close-cropped hair in raking light" },
  { img: "face-02", alt: "Portrait of a young man in a red striped shirt under a grey sky" },
  { img: "face-03", alt: "Portrait of an older man laughing, in a patterned cap" },
  { img: "face-04", alt: "Portrait of a woman with half her face in sunlight" },
];

const PLATES = [
  { img: "pattern-table", alt: "Paper pattern pieces and shears laid on black cloth", title: "The pattern", note: "Every cut is precise and made to order." },
  { img: "cloth-rolls", alt: "Rolls of black, white and undyed cloth beside a pair of shears", title: "The cloth", note: "Long-staple fibres and mineral dyes." },
  { img: "machine-light", alt: "A sewing machine needle lit by its own lamp", title: "The seam", note: "Engineered to last, stubbornly." },
];

const SIGN_KEY = "kore.manifesto.signed";

function SignBook() {
  const [signedName, setSignedName] = useState<string | null>(null);
  const [name, setName] = useState("");

  useEffect(() => {
    try { setSignedName(localStorage.getItem(SIGN_KEY)); } catch { /* ssr */ }
  }, []);

  const sign = (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    try { localStorage.setItem(SIGN_KEY, n); } catch { /* quota */ }
    setSignedName(n);
  };

  const unsign = () => {
    try { localStorage.removeItem(SIGN_KEY); } catch { /* */ }
    setSignedName(null);
    setName("");
  };

  const ask = usePageText("manifesto", "sign.title", "Add your name to the principles. Hold the house to them.");

  return (
    <section className="k-sec k-sign" data-tone="panel">
      <div className="k-wrap k-half">
        <h2 className="k-h1" aria-live="polite">{signedName ? `Signed, ${signedName}` : ask}</h2>
        {signedName ? (
          <div className="self-end">
            <p className="k-body">Your name is saved on this device, next to the five principles.</p>
            <button type="button" onClick={unsign} className="k-btn k-btn-ink mt-8">Remove signature</button>
          </div>
        ) : (
          <form onSubmit={sign} className="k-footer-join self-end">
            <label className="k-mono" htmlFor="sign-name">[Sign the book]</label>
            <div>
              <input id="sign-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" autoComplete="name" maxLength={80} required />
              <button type="submit" disabled={!name.trim()} className="k-btn k-btn-s k-btn-ink">Sign</button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}

function Page() {
  const eyebrow = usePageText("manifesto", "hero.eyebrow", "The KORE Manifesto");
  const intro = usePageText(
    "manifesto",
    "intro",
    "We started KORE because we couldn't find the right thing to wear. Most wardrobes are full but we all have our favourites and we like to wear them out until they're literally worn out, especially for guys who just reach and wear. So we decided to start making clothes for those people: the ones who play favourites and the ones who do but don't yet know why.",
  );
  return (
    <SiteShell padTop={false}>
      <PageHero eyebrow={eyebrow} title={<>Five principles.<br />One garment at a time.</>} media="/media/couture.mp4" position="50% 33%" />
      <section className="k-sec" data-tone="paper">
        <div className="k-wrap">
          <p className="k-h3 max-w-[980px] whitespace-pre-line">{intro}</p>
          <div className="mt-24"><Plates items={FACES} /></div>
          <ol className="k-rows mt-24">
            {TENETS.map((t) => (
              <li key={t.n}>
                <span className="k-mono">[{t.n}]</span>
                <h2 className="k-h3">{t.t}</h2>
                <p className="k-body k-muted">{t.b}</p>
              </li>
            ))}
          </ol>
          <div className="mt-24"><Plates items={PLATES} /></div>
        </div>
      </section>
      <SignBook />
    </SiteShell>
  );
}
