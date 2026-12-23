import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteShell } from "@/components/chrome/site-shell";
import { PageHero } from "@/components/chrome/page-hero";
import { Plates } from "@/components/house/plates";
import { Arrow } from "@/components/house/bits";
import { usePageText } from "@/lib/cms/page-content";

export const Route = createFileRoute("/atelier")({
  component: Page,
  head: () => ({
    meta: [
      { title: "Atelier | KORE" },
      { name: "description", content: "Where KORE is made. Named workshops, named hands." },
    ],
  }),
});

const HOUSES = [
  { city: "Porto", craft: "Shirting", years: "Est. 1962", img: "/photos/needle-cloth.webp" },
  { city: "Biella", craft: "Tailoring", years: "Est. 1947", img: "/photos/shears-pattern.webp" },
  { city: "Kyoto", craft: "Outerwear", years: "Est. 1981", img: "/photos/dark-cloth.webp" },
  { city: "Florence", craft: "Leather & repair", years: "Est. 1934", img: "/photos/leather-cut.webp" },
];

// Working tailors in Nigeria, photographed by others. Say where each picture was taken; never call them KORE staff.
const TRADE = [
  { img: "abuja-hands", alt: "Hands guiding white cloth under the needle of a black and gold sewing machine", title: "Hands and machine", note: "A tailor at work in Abuja. Photograph: Muhammad-Taha Ibrahim." },
  { img: "abuja-tailor", alt: "A tailor bent over his sewing machine, in black and white", title: "Head down", note: "A tailor at work in Abuja. Photograph: Muhammad-Taha Ibrahim." },
  { img: "kano-tailor", alt: "An older tailor sewing in warm window light", title: "A life at the bench", note: "A tailor at work in Kano. Photograph: Nasiru Othman." },
];

function Page() {
  const eyebrow = usePageText("atelier", "hero.eyebrow", "The Atelier");
  const subtitle = usePageText("atelier", "hero.subtitle", "Every KORE piece carries its maker. Four houses, three continents, paid above market.");
  const intro = usePageText(
    "atelier",
    "intro",
    "Every KORE product is designed to fit. One variant of each collection is made available at a thin limit. Only about 1 in 44 million people will ever own a KORE.\n\nThe product information is only accessible to the KORE owner and can be passed down across generations. Once a variant has reached limit production number, we cease creating that KORE. But all created versions can be recreated over and over again with the exact same specifications.\n\nSo, a parent can will their KORE to their child, and the product can continually be redesigned to fit, throughout that child's lifetime.",
  );
  const quote = usePageText("atelier", "quote", "KORE is ushering in a new era of ownership. Once you own your KORE, no one else will ever own an identical KORE product.");
  return (
    <SiteShell padTop={false}>
      <PageHero eyebrow={eyebrow} title={<>Named workshops.<br />Named hands.</>} subtitle={subtitle} media="/media/tailor.mp4" position="50% 40%" />
      <section className="k-sec" data-tone="paper">
        <div className="k-wrap">
          <div className="k-half-wide">
            <h2 className="k-h1">Made once, kept for generations</h2>
            <p className="k-lead whitespace-pre-line">{intro}</p>
          </div>
          <div className="k-cards mt-24" data-n="4">
            {HOUSES.map((h) => (
              <article key={h.city}>
                <div className="k-shot w-full aspect-[4/5]"><img src={h.img} alt="" loading="lazy" style={{ objectPosition: "50% 50%" }} /></div>
                <h3 className="k-lead">{h.city}</h3>
                <p className="k-small k-muted">{h.craft}</p>
                <span className="k-tag">{h.years}</span>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="k-sec" data-tone="paper">
        <div className="k-wrap">
          <h2 className="k-h1">The trade, up close</h2>
          <div className="mt-14"><Plates items={TRADE} /></div>
        </div>
      </section>
      <section className="k-sec" data-tone="panel" style={{ background: "var(--panel)" }}>
        <div className="k-wrap">
          <blockquote className="k-h1 max-w-[1100px] whitespace-pre-line">{quote}</blockquote>
          <Link to="/contact" className="k-btn k-btn-ink mt-8">Visit a house <Arrow /></Link>
        </div>
      </section>
    </SiteShell>
  );
}
