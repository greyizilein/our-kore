import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteShell } from "@/components/chrome/site-shell";
import { PageHero } from "@/components/chrome/page-hero";
import { Arrow } from "@/components/house/bits";
import { usePageText } from "@/lib/cms/page-content";

export const Route = createFileRoute("/membership")({
  component: Page,
  head: () => ({
    meta: [
      { title: "Membership | KORE" },
      { name: "description", content: "The Circle & memberships. Built around you." },
    ],
  }),
});

const TIERS = [
  {
    slug: "access" as const,
    name: "Access",
    price: "€50",
    period: "/ month",
    blurb: "Your entry into the KORE ecosystem.",
    perks: [
      "Full collection access",
      "Member-priced pieces",
      "KORE concierge",
      "Discounted repairs on all clothing",
      "Book 1 piece / 1 colour pre-release",
    ],
  },
  {
    slug: "reserve" as const,
    name: "Reserve",
    price: "€75",
    period: "/ month",
    blurb: "More access. More flexibility.",
    perks: [
      "Everything in Access",
      "Book 2 pieces / 1 colour pre-release",
      "Priority shipping",
      "Extended hold windows",
    ],
  },
  {
    slug: "atelier" as const,
    name: "Atelier",
    price: "€120",
    period: "/ month",
    blurb: "Full atelier privileges.",
    perks: [
      "Everything in Reserve",
      "Book 3 pieces / 2 colours pre-release",
      "Unlimited atelier visits",
      "Custom commission priority",
      "Dedicated atelier liaison",
    ],
  },
];

function Page() {
  const eyebrow  = usePageText("membership", "hero.eyebrow",  "Membership");
  const subtitle = usePageText("membership", "hero.subtitle", "The Circle & KORE memberships. Only for those who want to own their privilege, and want to state how they want to be known.");

  return (
    <SiteShell padTop={false}>
      <PageHero eyebrow={eyebrow} title="The Circle." subtitle={subtitle} media="/media/face-man.mp4" position="40% 20%">
        <Link to="/subscribe" search={{ tier: "circle" }} className="k-btn k-btn-solid">Apply for The Circle <Arrow /></Link>
      </PageHero>
      <section className="k-sec" data-tone="paper">
        <div className="k-wrap">
          <div className="k-half-wide">
            <div>
              <p className="k-mono k-dim mb-4">Exclusive membership</p>
              <h2 className="k-h1">The Circle</h2>
              <p className="k-lead mt-6 max-w-[440px]">Globally capped at 25 members. A seat in The Circle is not bought — it is earned and held.</p>
              <p className="k-h3 mt-8">€2,500 <span className="k-small k-muted">/ year</span></p>
              <p className="k-mono k-dim mt-2">25 members · worldwide</p>
            </div>
            <ul className="k-cards" data-n="2">{CIRCLE.map((p) => <li key={p} className="!flex-row"><Check />{p}</li>)}</ul>
          </div>
          <p className="k-mono k-dim mt-24 mb-4">Standard memberships</p>
          <h2 className="k-h1">Choose your tier.</h2>
          <div className="k-cards mt-12">
            {TIERS.map((t) => (
              <div key={t.slug}>
                <h3 className="k-lead !mt-0">{t.name}</h3>
                <p className="k-h1">{t.price} <span className="k-small k-muted tracking-normal">{t.period}</span></p>
                <p className="k-small k-muted">{t.blurb}</p>
                <ul className="grid gap-3 my-4 k-small">{t.perks.map((p) => <li key={p} className="flex gap-2"><Check />{p}</li>)}</ul>
                <Link to="/subscribe" search={{ tier: t.slug }} className="k-btn k-btn-ink w-full mt-auto">Join {t.name}</Link>
              </div>
            ))}
          </div>
          <p className="k-note mt-4">Prices in €. Charged in NGN at the live rate on the day of payment.</p>
        </div>
      </section>
      <section className="k-sec" data-tone="panel" style={{ background: "var(--panel)" }}>
        <div className="k-wrap">
          <blockquote className="k-h1 max-w-[1100px]">Worth is derived from fit, material intelligence, construction, functional utility, and the KORE experience of ownership.</blockquote>
          <p className="k-body mt-8">Grey, Izilein <span className="k-muted block">Founder, KORE</span></p>
        </div>
      </section>
    </SiteShell>
  );
}

const CIRCLE = ["Everything in Atelier", "One-of-one piece access", "Personal atelier liaison", "Circle member events", "Commission slots reserved annually", "Named in house archives"];

function Check() {
  return <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="var(--brand-text)" aria-hidden className="shrink-0 mt-px"><path d="m3 8.5 3.2 3.2L13 4.8" /></svg>;
}
