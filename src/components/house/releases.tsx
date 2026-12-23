import { Link } from "@tanstack/react-router";
import { usePageText } from "@/lib/cms/page-content";
import { useReleased } from "@/lib/released";
import { Arrow } from "./bits";

// The gallery of released pieces. It fills itself: set a product to "live" in
// Admin > Products and it appears here.
const WAITING = ["05", "06", "07", "08"];

export function Releases() {
  const title = usePageText("home", "releases.title", "New Release");
  const body = usePageText("home", "releases.body", "Each collection is released periodically. Each piece is intentional.");
  const items = useReleased();
  return (
    <section className="k-sec k-releases" id="releases" data-tone="paper">
      <div className="k-wrap">
        <h2 className="k-h1">{title}</h2>
        <p className="k-lead">{body}</p>
        {items?.length ? (
          <ul className="k-release-grid">
            {items.map((p) => (
              <li key={p.slug}>
                <Link to="/product/$slug" params={{ slug: p.slug }}>
                  <img src={p.hero || p.images[0]} alt="" loading="lazy" />
                  <span><b>{p.name}</b><Arrow /></span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <ul className="k-release-grid" data-waiting>
            {WAITING.map((n) => (
              <li key={n}><img src={`/photos/face-${n}.webp`} alt="" loading="lazy" /><span className="k-mono">Not yet released</span></li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
