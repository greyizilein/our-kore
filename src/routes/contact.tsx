import { createFileRoute } from "@tanstack/react-router";
import { SiteShell } from "@/components/chrome/site-shell";
import { usePageText } from "@/lib/cms/page-content";
import { whatsappUrl } from "@/lib/whatsapp";

export const Route = createFileRoute("/contact")({
  component: Page,
  head: () => ({
    meta: [
      { title: "Contact — KORE" },
      { name: "description", content: "Reach KORE on WhatsApp. We answer within a day." },
    ],
  }),
});

function Page() {
  const eyebrow  = usePageText("contact", "eyebrow",  "In conversation");
  const title    = usePageText("contact", "title",    "Write to us.");
  const response = usePageText("contact", "response", "We answer within a day.");

  return (
    <SiteShell>
      <section className="pt-28 px-6 lg:px-10 max-w-[1300px] mx-auto pb-32">
        <div className="grid lg:grid-cols-[1fr_1fr] gap-16 lg:gap-24 pb-16">
          <div>
            <p className="text-xs tracking-[0.25em] uppercase text-accent mb-3">{eyebrow}</p>
            <h1 className="font-display text-5xl md:text-7xl font-light leading-[0.92]">
              <em className="italic">{title}</em>
            </h1>
            <p className="mt-8 text-lg text-muted-foreground leading-relaxed max-w-md">
              {response} No bots, no tickets — a person at the atelier.
            </p>
          </div>

          <div className="self-end bg-foreground/[0.06] p-8">
            <p className="text-[10px] uppercase tracking-[0.25em] text-accent mb-1">WhatsApp</p>
            <a
              href={whatsappUrl()}
              target="_blank"
              rel="noreferrer"
              className="font-display text-3xl hover:text-accent transition-colors"
            >
              +234 813 929 3216
            </a>
            <a
              href={whatsappUrl()}
              target="_blank"
              rel="noreferrer"
              className="mt-8 flex h-14 items-center justify-center bg-foreground text-background text-xs font-semibold uppercase tracking-[0.14em] hover:bg-accent hover:text-paper transition-colors"
            >
              Message us on WhatsApp →
            </a>
            <p className="mt-10 text-[10px] uppercase tracking-[0.25em] text-accent mb-1">Email</p>
            <a
              href="mailto:xeros.opinion@gmail.com"
              className="font-display text-2xl break-all hover:text-accent transition-colors"
            >
              xeros.opinion@gmail.com
            </a>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
