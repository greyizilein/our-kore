import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { SiteShell } from "@/components/chrome/site-shell";
import { PageHero } from "@/components/chrome/page-hero";
import { Arrow } from "@/components/house/bits";
import { LazyVideo } from "@/components/chrome/lazy-video";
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

const FOUNDATIONS = [
  { n: "I", t: "Structured Fit", d: "Dense weave construction providing architectural hold and refined drape. The fabric has memory and retains the cut." },
  { n: "II", t: "Breathability", d: "Thermal regulation through fiber density and natural airflow channels. Wearable across climates without structural compromise." },
  { n: "III", t: "Durability", d: "Long-life construction methods preserve silhouette integrity. Built for years of wear." },
];

const PRINCIPLES = [
  { n: "I", t: "Modular Layering", d: "Every piece interacts with the next through proportion and geometry. Nothing is designed in isolation; the system's design is the KORE product." },
  { n: "II", t: "Precision Cut", d: "Tailored forms designed to showcase style without excess. The silhouette is resolved at the pattern stage; built from scratch for each person's frame." },
  { n: "III", t: "Timeless Design", d: "Structural silhouettes that outlast trends. Our KORE designs make each piece as relevant now as it will be fashionable five years later." },
  { n: "IV", t: "System Logic", d: "Fabric weight, hem length, and proportion are coordinated across the full collection. Owning more than two KORE products is a wardrobe system statement." },
];

function SystemPage() {
  const heroEyebrow = usePageText("system", "hero.eyebrow", "The System");
  const heroSubtitle = usePageText("system", "hero.subtitle", "A modular wardrobe architecture. Each piece resolves into the next. Built for longevity and permanence.");
  const [open, setOpen] = useState(0);

  return (
    <SiteShell padTop={false}>
      <PageHero eyebrow={heroEyebrow} title={<>Our<br />Kore</>} subtitle={heroSubtitle} media="/media/pattern.mp4" position="50% 30%">
        <Link to="/collection" className="k-btn k-btn-solid">See the Pieces <Arrow /></Link>
      </PageHero>

      <section className="k-sec" data-tone="paper">
        <div className="k-wrap">
          <dl className="k-cards" data-n="2">
            {STATS.map((s) => <div key={s.label}><dt className="k-h1">{s.v}</dt><dd className="k-small k-muted">{s.label}</dd></div>)}
          </dl>
          <div className="k-half-wide mt-24">
            <div>
              <p className="k-mono k-dim mb-4">Material Intelligence</p>
              <h2 className="k-h1">What it's made of</h2>
              <p className="k-lead mt-6 max-w-[440px]">Every textile is selected for structural performance, tactile quality, and longevity. Fabrics are engineered to work with the cut. Dense weave. Precise cuts.</p>
            </div>
            <div className="k-cards" data-n="1" style={{ gridTemplateColumns: "1fr" }}>
              <div><p className="k-mono k-dim">Three Foundations</p><h2 className="k-h3">The Fabric System</h2><p className="k-body k-muted">Each material choice is deliberate. Nothing is default. The textiles are as considered as the cut.</p></div>
              {FOUNDATIONS.map((m) => (
                <div key={m.n}><span className="k-mono k-dim">[{m.n}]</span><h3 className="k-lead !mt-0">{m.t}</h3><p className="k-body k-muted">{m.d}</p></div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="k-band" data-tone="film" aria-label="A sewing machine needle at work">
        <LazyVideo src="/media/needle.mp4" position="60% 50%" />
      </section>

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
