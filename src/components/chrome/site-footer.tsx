import { Link } from "@tanstack/react-router";
import { whatsappUrl } from "@/lib/whatsapp";
import { usePageText } from "@/lib/cms/page-content";

export function SiteFooter({ flush = false }: { flush?: boolean }) {
  const tagline = usePageText(
    "footer",
    "tagline",
    "Intelligent casualwear, made to order in Abuja. Every piece numbered, registered and rebuilt for life.",
  );
  const legal = usePageText("footer", "copy.legal", `© ${new Date().getFullYear()} KORE. Abuja, Nigeria.`);

  return (
    <footer className="house-foot" style={flush ? undefined : { marginTop: 96 }}>
      <div style={{ width: "min(100% - 2 * clamp(20px, 5vw, 96px), 1296px)", marginInline: "auto", flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
        <div className="close" aria-hidden="true">
          KORE
        </div>
        <div className="cols">
          <div>
            <p style={{ maxWidth: 380, color: "rgb(243 241 236 / 80%)", lineHeight: 1.6 }}>{tagline}</p>
          </div>
          <div>
            <h4>House</h4>
            <Link to="/collection">Collection</Link>
            <Link to="/system">System</Link>
            <Link to="/manifesto">Manifesto</Link>
            <Link to="/atelier">Company</Link>
            <Link to="/journal">Journal</Link>
          </div>
          <div>
            <h4>Ownership</h4>
            <Link to="/registry">Registry</Link>
            <Link to="/registry" hash="verify">Verify a piece</Link>
            <Link to="/membership">Membership</Link>
            <Link to="/inventory">Inventory</Link>
          </div>
          <div>
            <h4>Owners</h4>
            <Link to="/dashboard" search={{} as any}>My space</Link>
            <Link to="/cart">Bag</Link>
            <a href={whatsappUrl()} target="_blank" rel="noreferrer">
              WhatsApp concierge
            </a>
            <Link to="/contact">Contact</Link>
          </div>
        </div>
        <p className="legal">{legal}</p>
      </div>
    </footer>
  );
}
