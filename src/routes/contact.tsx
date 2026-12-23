import { createFileRoute } from "@tanstack/react-router";
import { SiteShell } from "@/components/chrome/site-shell";
import { PageHero } from "@/components/chrome/page-hero";
import { Arrow } from "@/components/house/bits";
import { Questions } from "@/components/house/stories";
import { usePageText } from "@/lib/cms/page-content";
import { whatsappUrl } from "@/lib/whatsapp";

export const Route = createFileRoute("/contact")({
  component: Page,
  head: () => ({
    meta: [
      { title: "Contact | KORE" },
      { name: "description", content: "Reach KORE on WhatsApp. We answer within a day." },
    ],
  }),
});

function Page() {
  const eyebrow  = usePageText("contact", "eyebrow",  "In conversation");
  const title    = usePageText("contact", "title",    "Write to us.");
  const response = usePageText("contact", "response", "We answer within a day.");

  return (
    <SiteShell padTop={false}>
      <PageHero eyebrow={eyebrow} title={title} subtitle={`${response} No bots, no tickets. A person at the atelier.`} media="/media/face-studio.mp4" position="50% 35%">
        <a href={whatsappUrl()} target="_blank" rel="noreferrer" className="k-btn k-btn-solid">Message us on WhatsApp <Arrow /></a>
      </PageHero>
      <section className="k-sec" data-tone="paper">
        <div className="k-wrap">
          <div className="k-cards" data-n="2">
            <div>
              <p className="k-mono k-dim">WhatsApp</p>
              <a href={whatsappUrl()} target="_blank" rel="noreferrer" className="k-h3">+234 813 929 3216</a>
              <p className="k-small k-muted">The quickest way to reach us, for orders, repairs and sizing.</p>
            </div>
            <div>
              <p className="k-mono k-dim">Email</p>
              <a href="mailto:xeros.opinion@gmail.com" className="k-h3 break-all">xeros.opinion@gmail.com</a>
              <p className="k-small k-muted">For press, partnerships and anything that needs an attachment.</p>
            </div>
          </div>
        </div>
      </section>
      <Questions />
    </SiteShell>
  );
}
