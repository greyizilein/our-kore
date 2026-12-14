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

  return (
    <SiteShell padTop={false} flushFooter>
      {/* HERO — the film, full bleed; words on its dark foot */}
      <section className="relative min-h-[100svh] flex flex-col justify-end overflow-hidden bg-void text-paper">
        <LazyVideo
          src="/v-theme/hero.mp4"
          poster="/posters/hero.jpg"
          className="absolute inset-0 h-full w-full"
          preload="auto"
        />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,color-mix(in_oklab,var(--void)_45%,transparent)_0%,transparent_18%,transparent_40%,color-mix(in_oklab,var(--void)_92%,transparent)_82%)]" />

        <div className="relative z-10 w-full mx-auto max-w-[1600px] px-6 lg:px-10 pt-32 pb-7 sm:pb-12">
          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
            className="eyebrow text-paper/90"
          >
            {eyebrow}
          </motion.p>
          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.1 }}
            className="mt-1.5 eyebrow text-paper/70"
          >
            Shipping worldwide
          </motion.p>

          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
            className="display mt-6 text-[clamp(4.5rem,13vw,12rem)] leading-[0.86] tracking-[-0.035em]"
          >
            {heroL1}
            <span className="block italic font-light -ml-1">{heroL2}</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4, duration: 1 }}
            className="mt-6 max-w-md text-base leading-relaxed text-paper/90"
          >
            {subhead}
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.7, duration: 0.8 }}
            className="mt-7 flex items-center gap-6"
          >
            <Link
              to="/collection"
              className="flex-1 sm:flex-none h-14 px-5 sm:px-8 inline-flex items-center justify-center whitespace-nowrap bg-paper text-ink text-xs font-semibold uppercase tracking-[0.12em] hover:bg-accent hover:text-paper transition-colors"
            >
              {ctaPrimary}
            </Link>
            <a
              href={whatsappUrl()}
              target="_blank"
              rel="noreferrer"
              className="whitespace-nowrap text-xs font-semibold uppercase tracking-[0.12em] text-paper hover:text-paper/70 transition-colors"
            >
              {ctaSecondary}
            </a>
          </motion.div>

          {/* Marquee strip */}
          <div className="mt-7 -mx-6 lg:-mx-10 overflow-hidden">
            <div className="flex gap-12 whitespace-nowrap text-[10px] font-medium uppercase tracking-[0.24em] text-paper/75 animate-[scroll_40s_linear_infinite]">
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
        </div>
      </section>

      {/* PILLARS — dark field, numerals in the accent */}
      <section className="bg-void text-paper">
        <Stagger className="mx-auto max-w-[1600px] px-6 lg:px-10 py-20 sm:py-28 grid gap-14 lg:grid-cols-3 lg:gap-12">
          {pillars.map((p) => (
            <StaggerChild key={p.n}>
              <div className="font-display font-light text-accent text-[120px] leading-[0.8] tracking-[-0.06em]">{p.n}</div>
              <h3 className="mt-4 font-display italic text-4xl sm:text-[2.75rem] leading-none">{p.t}</h3>
              <p className="mt-3 max-w-sm text-[17px] leading-relaxed text-paper/75">{p.d}</p>
            </StaggerChild>
          ))}
        </Stagger>
      </section>

      {/* FORMME I — NEW RELEASE, on void */}
      <section className="bg-void text-paper">
        <div className="mx-auto max-w-[1600px] px-6 lg:px-10 pt-20 pb-24 sm:py-28">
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

      {/* KORE FILMS — sliding filmstrip on mobile, names set into each frame's foot */}
      <section className="bg-void text-paper py-20 sm:py-28">
        <FadeUp className="mx-auto max-w-[1600px] px-6 lg:px-10 flex flex-col sm:flex-row sm:justify-between sm:items-end gap-4 mb-10 sm:mb-14">
          <div>
            <div className="eyebrow text-paper/60">In motion</div>
            <h2 className="mt-3 font-display font-light text-6xl sm:text-7xl leading-[0.9] tracking-[-0.035em]">
              The KORE <em className="text-accent">films</em>
            </h2>
          </div>
          <Link to="/collection" className="eyebrow text-accent hover:opacity-70 transition-opacity">
            Enter the collection →
          </Link>
        </FadeUp>

        {/* Mobile filmstrip: slides by */}
        <div className="sm:hidden overflow-hidden">
          <div className="flex w-max gap-5 animate-[scroll_38s_linear_infinite]">
            {[...KORE_FILMS, ...KORE_FILMS].map((film, index) => (
              <Link key={`${film.name}-${index}`} to="/collection" className="group block shrink-0 w-[72vw]">
                <div className="aspect-[3/4] bg-ink relative overflow-hidden">
                  <LazyVideo src={film.src} poster={film.poster} className="absolute inset-0 h-full w-full" />
                </div>
                <h3 className="relative z-10 -mt-8 px-5 font-display italic font-light text-4xl leading-[0.95] tracking-[-0.04em]">
                  {film.name}
                </h3>
              </Link>
            ))}
          </div>
        </div>

        <div className="hidden sm:grid mx-auto max-w-[1600px] px-6 lg:px-10 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {KORE_FILMS.map((film) => (
            <Link key={film.name} to="/collection" className="group block">
              <div className="aspect-[3/4] bg-ink relative overflow-hidden">
                <LazyVideo
                  src={film.src}
                  poster={film.poster}
                  className="absolute inset-0 h-full w-full transition-transform duration-700 group-hover:scale-[1.03]"
                />
              </div>
              <h3 className="relative z-10 -mt-8 font-display italic font-light text-5xl leading-[0.95] tracking-[-0.04em]">
                {film.name}
              </h3>
            </Link>
          ))}
        </div>
      </section>

      {/* MEMBERSHIP TIERS — each tier its own tone */}
      <section className="bg-void text-paper pt-6 sm:pt-10">
        <FadeUp className="mx-auto max-w-[1600px] px-6 lg:px-10 mb-10 flex flex-col sm:flex-row sm:justify-between sm:items-end gap-4">
          <div>
            <div className="eyebrow text-accent mb-3">Membership</div>
            <h2 className="font-display font-light text-6xl lg:text-7xl leading-[0.9] tracking-[-0.035em]">
              Choose your <em className="text-accent">circle</em>.
            </h2>
          </div>
          <Link to="/membership" className="eyebrow text-paper/70 hover:text-paper transition-colors">
            Compare all →
          </Link>
        </FadeUp>

        <div className="mx-auto max-w-[1600px] lg:px-10 grid md:grid-cols-3">
          {SUBSCRIPTION_TIERS.map((tier, i) => {
            const featured = (tier as any).featured;
            const tone = featured ? "bg-paper/[0.09] text-paper" : "bg-ink text-paper";
            const btn = featured
              ? "bg-accent text-paper hover:opacity-90"
              : "bg-paper text-ink hover:bg-accent hover:text-paper";
            return (
              <div key={tier.slug} className={`px-6 py-11 sm:p-10 flex flex-col h-full ${tone}`}>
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
                  className={`mt-auto h-14 inline-flex items-center justify-center text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors ${btn}`}
                >
                  Join {tier.name} →
                </Link>
              </div>
            );
          })}
        </div>
      </section>

      {/* FOUNDER QUOTE — original style, in full */}
      <section className="bg-void text-paper">
        <FadeUp className="py-16 px-6 lg:px-10">
          <div className="pl-5 border-l-2 border-accent/60 max-w-2xl">
            <p className="font-display italic text-base md:text-lg lg:text-xl font-light leading-relaxed text-paper/80">
              "{founderQuote}"
            </p>
            <p className="mt-4 text-[10px] uppercase tracking-[0.3em] text-accent">Grey, Izilein</p>
            <p className="mt-1 text-[10px] uppercase tracking-[0.3em] text-paper/60">Founder, KORE</p>
          </div>
        </FadeUp>
      </section>

      {/* MEMBERSHIP CTA — the one field of colour */}
      <section className="bg-accent text-paper">
        <FadeUp className="mx-auto max-w-[1600px] px-6 lg:px-10 py-20 sm:py-28">
          <div className="eyebrow opacity-80">{memEyebrow}</div>
          <h2 className="mt-5 font-display font-light text-[clamp(3.75rem,8vw,6.5rem)] leading-[0.92] tracking-[-0.035em] max-w-4xl whitespace-pre-line">
            {memTitle}
          </h2>
          <p className="mt-6 max-w-xl text-base leading-relaxed whitespace-pre-line">
            {memBody}
          </p>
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
