import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { SiteShell } from "@/components/chrome/site-shell";
import { whatsappUrl } from "@/lib/whatsapp";
import { LazyVideo } from "@/components/chrome/lazy-video";
import { FadeUp, Stagger, StaggerChild } from "@/lib/animation";
import { usePageText } from "@/lib/cms/page-content";

const SUBSCRIPTION_TIERS = [
  {
    slug: "access",
    name: "Access",
    price: "€50",
    period: "/ month",
    perks: ["Full collection access", "Member pricing", "KORE concierge", "Discounted repairs", "Book 1 piece pre-release"],
  },
  {
    slug: "reserve",
    name: "Reserve",
    price: "€75",
    period: "/ month",
    perks: ["Everything in Access", "Book 2 pieces pre-release", "Priority shipping", "Extended holds"],
    featured: true,
  },
  {
    slug: "atelier",
    name: "Atelier",
    price: "€120",
    period: "/ month",
    perks: ["Everything in Reserve", "Book 3 pieces / 2 colours", "Unlimited atelier visits", "Dedicated liaison"],
  },
] as const;

const FORMME_I_RELEASE = [
  { src: "/formme-i/blue-set.svg", name: "KORE Blue", position: "Full colour set" },
  { src: "/formme-i/yellow-set.svg", name: "Signal Yellow", position: "Full colour set" },
] as const;

const KORE_FILMS = [
  { src: "/v-theme/reel1.mp4", poster: "/posters/reel1.jpg", name: "Field Overcoat" },
  { src: "/v-theme/reel2.mp4", poster: "/posters/reel2.jpg", name: "Atelier Trouser" },
  { src: "/v-theme/reel3.mp4", poster: "/posters/reel3.jpg", name: "Considered Knit" },
] as const;

export const Route = createFileRoute("/")({
  component: Index,
  head: () => ({
    meta: [
      { title: "KORE — Intelligent Casualwear" },
      { name: "description", content: "A small, considered wardrobe that thinks with you." },
    ],
  }),
});

function Index() {
  const eyebrow    = usePageText("home", "hero.eyebrow",        "NEW RELEASE — FORMME I");
  const heroL1     = usePageText("home", "hero.title.1",        "Intelligent");
  const heroL2     = usePageText("home", "hero.title.2",        "casualwear.");
  const subhead    = usePageText("home", "hero.subhead",        "Intelligent wardrobe systems: engineered for the people who already know what they want, and for the ones learning to.");
  const ctaPrimary = usePageText("home", "hero.cta.primary",    "Enter the collection");
  const ctaSecondary = usePageText("home", "hero.cta.secondary","Speak to KORE");
  const pillars = [
    { n: "I", t: usePageText("home", "pillar.1.title", "Intelligent"), d: usePageText("home", "pillar.1.body", "Every piece is intentionally functional. Nothing exists for fashion's sake. Each resolves into the next.") },
    { n: "II", t: usePageText("home", "pillar.2.title", "Engineered"),  d: usePageText("home", "pillar.2.body", "Cut, fabric and finish are tested for years of wear. Our form is the residue of function.") },
    { n: "III", t: usePageText("home", "pillar.3.title", "Luxurious"),   d: usePageText("home", "pillar.3.body", "Each collection is released periodically. Each piece is intentional. User-Specific. Non-replicable.") },
  ];
  const founderQuote = usePageText("home", "founder.quote", "Worth is derived from fit, material intelligence, construction, functional utility, and the KORE experience of ownership. Only 1 out of every 44 million people on Earth will ever own KORE, and we're fine with that. We don't intend to be popular; we want to sell perfectly good clothes that'll last a really long time.");
  const memEyebrow = usePageText("home", "membership.eyebrow", "Membership");
  const memTitle   = usePageText("home", "membership.title",   "For the wardrobe you'll keep ten years.");
  const memBody    = usePageText("home", "membership.body",    "Members access new collections, discounted repairs, recraftings upon damage, and access to special editions ever open to a global 25-member circle. All in fit sizes, personal preferences and the KORE-class taste.");
  const memCta     = usePageText("home", "membership.cta",     "Become a member");

  const sectionLabel = "font-mono text-[11px] uppercase tracking-[0.18em]";
  const wrap = "mx-auto max-w-[1600px] px-6 lg:px-10";

  return (
    <SiteShell padTop={false} flushFooter>
      {/* HERO — paper, ruled; the film sits in a numbered card */}
      <section className="bg-paper text-ink pt-28 lg:pt-32">
        <div className={`${wrap} grid lg:grid-cols-[1.15fr_1fr] gap-10 lg:gap-14 items-stretch`}>
          <div className="flex flex-col justify-between py-2">
            <div>
              <div className={`${sectionLabel} flex flex-wrap items-center gap-x-4 gap-y-2`}>
                <span className="border border-ink px-2.5 py-1">KORE</span>
                <span>{eyebrow}</span>
              </div>
              <motion.h1
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
                className="display mt-8 text-[clamp(3.75rem,9.6vw,9rem)] leading-[0.9] tracking-[-0.04em]"
              >
                {heroL1}
                <span className="block italic font-light text-accent">{heroL2}</span>
              </motion.h1>
              <p className="mt-8 max-w-md text-lg leading-relaxed">{subhead}</p>
              <div className="mt-9 flex flex-wrap items-center gap-3">
                <Link
                  to="/collection"
                  className="h-14 px-8 inline-flex items-center bg-ink text-paper text-xs font-semibold uppercase tracking-[0.14em] hover:bg-accent transition-colors"
                >
                  {ctaPrimary}
                </Link>
                <a
                  href={whatsappUrl()}
                  target="_blank"
                  rel="noreferrer"
                  className="h-14 px-8 inline-flex items-center border border-ink text-xs font-semibold uppercase tracking-[0.14em] hover:bg-ink hover:text-paper transition-colors"
                >
                  {ctaSecondary}
                </a>
              </div>
            </div>
            <p className={`${sectionLabel} mt-10 opacity-70`}>Shipping worldwide</p>
          </div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3, duration: 1 }}
            className="relative min-h-[460px] lg:min-h-[640px] overflow-hidden bg-void text-paper"
          >
            <LazyVideo src="/v-theme/hero.mp4" poster="/posters/hero.jpg" preload="auto" className="absolute inset-0 h-full w-full" />
            <div className="absolute inset-0 bg-[linear-gradient(180deg,color-mix(in_oklab,var(--void)_55%,transparent),transparent_30%,transparent_55%,color-mix(in_oklab,var(--void)_85%,transparent))]" />
            <div className={`${sectionLabel} absolute top-6 inset-x-6 flex justify-between`}>
              <span>Passport</span>
              <span>KORE-001</span>
            </div>
            <div className="absolute bottom-6 inset-x-6 flex items-end justify-between">
              <div className="font-display font-light text-[clamp(4rem,9vw,8rem)] leading-[0.8] tracking-[-0.05em]">
                No.<br />001
              </div>
              <p className={`${sectionLabel} text-right opacity-80`}>Owner<br />verified</p>
            </div>
          </motion.div>
        </div>

        {/* Marquee strip */}
        <div className="mt-12 border-y border-ink overflow-hidden">
          <div className="flex gap-12 py-4 whitespace-nowrap text-[10px] font-medium uppercase tracking-[0.24em] animate-[scroll_40s_linear_infinite]">
            {Array.from({ length: 6 }).map((_, i) => (
              <span key={i} className="flex gap-12">
                <span>· Modular layering ·</span>
                <span>· Limited production ·</span>
                <span>· Engineered for form ·</span>
                <span>· Architectural cut ·</span>
                <span>· Wardrobe systems ·</span>
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* PILLARS — ruled columns */}
      <section className="bg-paper text-ink">
        <Stagger className={`${wrap} grid lg:grid-cols-3 lg:divide-x divide-ink/80`}>
          {pillars.map((p) => (
            <StaggerChild key={p.n} className="py-16 lg:py-24 lg:px-10 first:lg:pl-0 last:lg:pr-0">
              <div className="flex items-baseline gap-4">
                <span className="font-display font-light text-accent text-5xl leading-none">{p.n}</span>
                <h3 className="font-display italic text-4xl sm:text-5xl leading-none">{p.t}</h3>
              </div>
              <p className="mt-5 max-w-sm text-[17px] leading-relaxed">{p.d}</p>
            </StaggerChild>
          ))}
        </Stagger>
      </section>

      {/* BAND FILM — full bleed */}
      <section className="relative h-[70svh] min-h-[420px] overflow-hidden bg-void">
        <LazyVideo src="/v-theme/band.mp4" poster="/posters/band.jpg" className="absolute inset-0 h-full w-full" />
      </section>

      {/* FORMME I — ink panel */}
      <section className="bg-void text-paper">
        <div className={`${wrap} pt-20 pb-24 sm:py-28`}>
          <FadeUp className="flex flex-col lg:flex-row lg:justify-between lg:items-end gap-6 mb-10 sm:mb-14">
            <div>
              <span className="inline-block bg-paper text-ink px-3 py-1.5 text-[10px] font-semibold tracking-[0.16em] uppercase">
                New Release
              </span>
              <h2 className="mt-5 font-display font-light whitespace-nowrap text-[clamp(3.25rem,15.5vw,11rem)] leading-[0.9] tracking-[-0.05em]">
                FORMME <em>I</em>
              </h2>
              <p className="mt-6 max-w-sm text-[17px] leading-relaxed text-paper/75">
                The complete outer shirt, inner layer and relaxed cuffed trouser system. Available as a full set.
              </p>
            </div>
            <div className="flex items-baseline gap-5 lg:flex-col lg:items-end lg:gap-3">
              <p className="font-display font-light text-4xl tracking-[-0.02em]">₦350,000</p>
              <Link
                to="/product/$slug"
                params={{ slug: "formme-i-full-set" }}
                className="text-[11px] font-semibold tracking-[0.14em] uppercase text-accent hover:opacity-70 transition-opacity"
              >
                View the release →
              </Link>
            </div>
          </FadeUp>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-14 sm:gap-6">
            {FORMME_I_RELEASE.map((look, index) => (
              <motion.article
                key={look.name}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 1, delay: index * 0.12, ease: [0.22, 1, 0.36, 1] }}
              >
                <Link to="/product/$slug" params={{ slug: "formme-i-full-set" }} className="group block">
                  <div className="relative aspect-[9/16] sm:aspect-[3/4] overflow-hidden bg-[#e6e0db]">
                    <img
                      src={look.src}
                      alt={`FORMME I in ${look.name}`}
                      loading="lazy"
                      decoding="async"
                      className="absolute inset-0 h-full w-full object-cover object-top transition-transform duration-[1200ms] ease-out group-hover:scale-[1.02]"
                    />
                    <span className="absolute top-4 left-4 bg-paper text-ink px-3 py-1.5 text-[10px] font-semibold tracking-[0.16em] uppercase">
                      New Release
                    </span>
                  </div>
                  <div className="pt-5 grid grid-cols-[1fr_auto] items-baseline gap-x-4">
                    <h3 className="col-span-2 font-display text-2xl tracking-[-0.02em]">FORMME I · {look.name}</h3>
                    <p className="mt-1.5 text-sm text-paper/60">{look.position}</p>
                    <p className="text-[15px] whitespace-nowrap">₦350,000</p>
                  </div>
                </Link>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      {/* KORE FILMS — paper */}
      <section className="bg-paper text-ink py-20 sm:py-28">
        <FadeUp className={`${wrap} flex flex-col sm:flex-row sm:justify-between sm:items-end gap-4 mb-10 sm:mb-14`}>
          <div>
            <div className={`${sectionLabel} opacity-70`}>In motion</div>
            <h2 className="mt-3 font-display font-light text-6xl sm:text-7xl leading-[0.9] tracking-[-0.035em]">
              The KORE <em className="text-accent">films</em>
            </h2>
          </div>
          <Link to="/collection" className="eyebrow text-accent hover:opacity-70 transition-opacity">
            Enter the collection →
          </Link>
        </FadeUp>

        <div className="sm:hidden overflow-hidden">
          <div className="flex w-max gap-5 animate-[scroll_38s_linear_infinite]">
            {[...KORE_FILMS, ...KORE_FILMS].map((film, index) => (
              <Link key={`${film.name}-${index}`} to="/collection" className="group block shrink-0 w-[72vw]">
                <div className="aspect-[3/4] bg-ink relative overflow-hidden">
                  <LazyVideo src={film.src} poster={film.poster} className="absolute inset-0 h-full w-full" />
                </div>
                <h3 className="mt-4 font-display italic font-light text-3xl leading-[0.95] tracking-[-0.03em]">{film.name}</h3>
              </Link>
            ))}
          </div>
        </div>

        <div className={`hidden sm:grid ${wrap} sm:grid-cols-2 lg:grid-cols-3 gap-6`}>
          {KORE_FILMS.map((film, i) => (
            <Link key={film.name} to="/collection" className="group block">
              <div className="aspect-[3/4] bg-ink relative overflow-hidden">
                <LazyVideo
                  src={film.src}
                  poster={film.poster}
                  className="absolute inset-0 h-full w-full transition-transform duration-700 group-hover:scale-[1.03]"
                />
              </div>
              <div className="mt-4 flex items-baseline justify-between border-t border-ink pt-3">
                <h3 className="font-display italic font-light text-4xl leading-[0.95] tracking-[-0.03em]">{film.name}</h3>
                <span className={sectionLabel}>0{i + 1}</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* MEMBERSHIP TIERS — ruled grid */}
      <section className="bg-paper text-ink border-t border-ink">
        <FadeUp className={`${wrap} pt-16 sm:pt-20 mb-10 flex flex-col sm:flex-row sm:justify-between sm:items-end gap-4`}>
          <div>
            <div className={`${sectionLabel} text-accent mb-3`}>Membership</div>
            <h2 className="font-display font-light text-6xl lg:text-7xl leading-[0.9] tracking-[-0.035em]">
              Choose your <em className="text-accent">circle</em>.
            </h2>
          </div>
          <Link to="/membership" className="eyebrow hover:text-accent transition-colors">
            Compare all →
          </Link>
        </FadeUp>

        <div className={`${wrap} pb-20 sm:pb-28`}>
          <div className="grid md:grid-cols-3 border border-ink md:divide-x divide-y md:divide-y-0 divide-ink">
            {SUBSCRIPTION_TIERS.map((tier) => {
              const featured = (tier as any).featured;
              return (
                <div key={tier.slug} className={`p-8 sm:p-10 flex flex-col h-full ${featured ? "bg-ink text-paper" : ""}`}>
                  <div className="flex items-start justify-between gap-4">
                    <h3 className="font-display italic font-light text-5xl leading-none">{tier.name}</h3>
                    <div className="text-right">
                      <span className="block font-display font-light text-5xl leading-none tracking-[-0.03em]">{tier.price}</span>
                      <span className="text-[13px] opacity-70">{tier.period}</span>
                    </div>
                  </div>
                  <ul className="mt-7 space-y-3 mb-8 flex-1">
                    {tier.perks.map((p) => (
                      <li key={p} className="flex gap-3 text-base">
                        <span className="opacity-50">—</span>
                        {p}
                      </li>
                    ))}
                  </ul>
                  <Link
                    to="/subscribe"
                    search={{ tier: tier.slug }}
                    className={`mt-auto h-14 inline-flex items-center justify-center text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors ${
                      featured ? "bg-accent text-paper hover:opacity-90" : "bg-ink text-paper hover:bg-accent"
                    }`}
                  >
                    Join {tier.name} →
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FOUNDER QUOTE */}
      <section className="bg-bone text-ink border-t border-ink">
        <FadeUp className={`${wrap} py-20 sm:py-28`}>
          <div className="pl-6 border-l-2 border-accent max-w-3xl">
            <p className="font-display italic text-xl md:text-2xl lg:text-3xl font-light leading-relaxed">
              "{founderQuote}"
            </p>
            <p className="mt-6 text-[10px] uppercase tracking-[0.3em] text-accent">Grey, Izilein</p>
            <p className="mt-1 text-[10px] uppercase tracking-[0.3em] opacity-60">Founder, KORE</p>
          </div>
        </FadeUp>
      </section>

      {/* MEMBERSHIP CTA — the one field of colour */}
      <section className="bg-accent text-paper">
        <FadeUp className={`${wrap} py-20 sm:py-28`}>
          <div className="eyebrow opacity-80">{memEyebrow}</div>
          <h2 className="mt-5 font-display font-light text-[clamp(3.75rem,8vw,6.5rem)] leading-[0.92] tracking-[-0.035em] max-w-4xl whitespace-pre-line">
            {memTitle}
          </h2>
          <p className="mt-6 max-w-xl text-base leading-relaxed whitespace-pre-line">{memBody}</p>
          <Link
            to="/membership"
            className="mt-9 w-full sm:w-auto h-14 px-10 inline-flex items-center justify-center bg-paper text-ink text-xs font-semibold uppercase tracking-[0.14em] hover:bg-ink hover:text-paper transition-colors"
          >
            {memCta}
          </Link>
        </FadeUp>
      </section>

      <style>{`
        @keyframes scroll {
          from { transform: translateX(0); }
          to { transform: translateX(-50%); }
        }
      `}</style>
    </SiteShell>
  );
}
