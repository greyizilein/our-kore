import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { SiteShell } from "@/components/chrome/site-shell";
import { PageHero } from "@/components/chrome/page-hero";
import { Arrow } from "@/components/house/bits";
import { Architecture, Proof } from "@/components/house/intelligence";
import { Plus } from "@/components/house/icons";
import { Closing } from "@/components/house/stories";
import { usePageText } from "@/lib/cms/page-content";

export const Route = createFileRoute("/system")({
  component: SystemPage,
  head: () => ({
    meta: [
      { title: "The System | KORE" },
      { name: "description", content: "A modular wardrobe architecture. One logic, no restocks." },
      { property: "og:title", content: "The System | KORE" },
      { property: "og:description", content: "One wardrobe logic. No restocks." },
    ],
  }),
});

const STATS = [
  { v: "∞", label: "Modular Combinations" },
  { v: "0×", label: "Restocks — Ever" },
];

const PRINCIPLES = [
  { n: "I", t: "Modular Layering", d: "Every piece interacts with the next through proportion and geometry. Nothing is designed in isolation; the system's design is the KORE product." },
  { n: "II", t: "Precision Cut", d: "Tailored forms designed to showcase style without excess. The silhouette is resolved at the pattern stage; built from scratch for each person's frame." },
  { n: "III", t: "Timeless Design", d: "Structural silhouettes that outlast trends. Our KORE designs make each piece as relevant now as it will be fashionable five years later." },
  { n: "IV", t: "System Logic", d: "Hem length and proportion are coordinated across the full collection. Owning more than two KORE products is a wardrobe system statement." },
];

function SystemPage() {
  const heroEyebrow = usePageText("system", "hero.eyebrow", "The System");
  const heroSubtitle = usePageText("system", "hero.subtitle", "A modular wardrobe architecture. Each piece resolves into the next. Built for longevity and permanence.");
  const [open, setOpen] = useState(0);

  return (
    <SiteShell padTop={false}>
      <PageHero eyebrow={heroEyebrow} title={<>Our<br />Kore</>} subtitle={heroSubtitle} media="/media/reel2.mp4" position="50% 18%">
        <Link to="/collection" className="k-btn k-btn-solid">See the Pieces <Arrow /></Link>
      </PageHero>

      <section className="k-sec" data-tone="paper">
        <div className="k-wrap">
          <dl className="k-cards" data-n="2">
            {STATS.map((s) => <div key={s.label}><dt className="k-h1">{s.v}</dt><dd className="k-small k-muted">{s.label}</dd></div>)}
          </dl>
        </div>
      </section>

      <Architecture />
      <Proof />

      <section className="k-sec" data-tone="brand" style={{ background: "var(--brand)", color: "var(--on-brand)" }}>
        <div className="k-wrap"><blockquote className="k-h1 max-w-[900px]">Engineered for the body that moves with purpose.</blockquote></div>
      </section>

      <section className="k-sec k-faq" data-tone="paper">
        <div className="k-wrap k-half-wide">
          <div><h2 className="k-h3">Architectural Construction</h2><p className="k-mono k-dim mt-4">IV Principles</p></div>
          <div className="k-faq-list">
            {PRINCIPLES.map((p, i) => (
              <div key={p.n} data-open={open === i || undefined}>
                <h3><button type="button" aria-expanded={open === i} onClick={() => setOpen(i === open ? -1 : i)}>{p.t}<Plus /></button></h3>
                <div className="k-fold"><div inert={open !== i}><p>{p.d}</p></div></div>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="k-sec" data-tone="panel" style={{ background: "var(--panel)" }}>
        <div className="k-wrap">
          <h2 className="k-h1">Explore The Collection</h2>
          <p className="k-lead mt-6">All collections. One wardrobe logic. Zero restocks.</p>
          <div className="k-row mt-8">
            <Link to="/collection" className="k-btn k-btn-ink">View Collection <Arrow /></Link>
            <Link to="/manifesto" className="k-btn k-btn-soft">Read Manifesto</Link>
          </div>
        </div>
      </section>
      <Closing />
    </SiteShell>
  );
}
