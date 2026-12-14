import { whatsappUrl } from "@/lib/whatsapp";
import { Link } from "@tanstack/react-router";
import { usePageText } from "@/lib/cms/page-content";

function FooterLink({ to, children }: { to: Parameters<typeof Link>[0]["to"]; children: React.ReactNode }) {
  return (
    <Link
      to={to as any}
      className="group relative block text-muted-foreground hover:text-foreground transition-colors duration-200 w-fit"
    >
      {children}
      <span className="absolute bottom-0 left-0 w-0 h-px bg-foreground group-hover:w-full transition-all duration-300" />
    </Link>
  );
}

export function SiteFooter({ flush = false }: { flush?: boolean }) {
  const tagline = usePageText(
    "footer",
    "tagline",
    "Intelligent casualwear. Architectural tailoring that balances structure with function, precision with comfort. Limited by design. Permanent by intent.",
  );
  const legal = usePageText("footer", "copy.legal", `© ${new Date().getFullYear()} KORE. WARDROBE DESIGN SYSTEMS`);

  return (
    <footer className={flush ? "" : "mt-32"}>
      <div className="mx-auto max-w-[1600px] px-6 lg:px-10 pt-20 pb-10 grid gap-12 md:grid-cols-4">
        <div className="md:col-span-2">
          <div className="font-display font-light text-6xl tracking-[0.12em] uppercase">KORE</div>
          <p className="mt-5 max-w-sm text-[15px] text-muted-foreground leading-relaxed whitespace-pre-line">
            {tagline}
          </p>
        </div>
        <div className="text-base space-y-3.5">
          <div className="eyebrow text-muted-foreground mb-4">Discover</div>
          <FooterLink to="/collection">Collection</FooterLink>
          <FooterLink to="/manifesto">Manifesto</FooterLink>
          <FooterLink to="/journal">Journal</FooterLink>
          <FooterLink to="/atelier">Atelier</FooterLink>
          <FooterLink to="/membership">Membership</FooterLink>
        </div>
        <div className="text-base space-y-3.5">
          <div className="eyebrow text-muted-foreground mb-4">Account</div>
          <FooterLink to="/dashboard">My Space</FooterLink>
          <FooterLink to="/cart">Bag</FooterLink>
          <a
            href={whatsappUrl()}
            target="_blank"
            rel="noreferrer"
            className="group relative block text-muted-foreground hover:text-foreground transition-colors duration-200 w-fit"
          >
            WhatsApp
            <span className="absolute bottom-0 left-0 w-0 h-px bg-foreground group-hover:w-full transition-all duration-300" />
          </a>
          <FooterLink to="/contact">Contact</FooterLink>
        </div>
      </div>
      <div>
        <div className="mx-auto max-w-[1600px] px-6 lg:px-10 pt-6 pb-10 text-[10px] font-medium uppercase tracking-[0.2em] text-muted-foreground">
          <span>{legal}</span>
        </div>
      </div>
    </footer>
  );
}
