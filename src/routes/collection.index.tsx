import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { SiteShell } from "@/components/chrome/site-shell";
import { VariantStrip } from "@/components/chrome/variant-strip";
import { DEFAULT_COLLECTIONS, mergeCollections, type CollectionSet } from "@/lib/collections";
import { getSiteContent } from "@/lib/cms.functions";
import { PageHero } from "@/components/chrome/page-hero";
import { Arrow } from "@/components/house/bits";
import { Closing } from "@/components/house/stories";
import { onShowOnly, useReleased } from "@/lib/released";
import { Releases } from "@/components/house/releases";
import { usePageText } from "@/lib/cms/page-content";

export const Route = createFileRoute("/collection/")({
  component: GalleryPage,
  head: () => ({
    meta: [
      { title: "Collections | KORE" },
      { name: "description", content: "KORE offers four major collections with limited variants under each collection." },
      { property: "og:title", content: "Collections — KORE" },
      { property: "og:description", content: "Walk the gallery. Each collection is a chapter, not a season." },
    ],
  }),
});

function GalleryPage() {
  const cEyebrow  = usePageText("collection", "hero.eyebrow",  "Collections");
  const cTitle    = usePageText("collection", "hero.title",    "A gallery of art, worn daily.");
  const cSubtitle = usePageText("collection", "hero.subtitle", "KORE offers four major collections with limited variants under each collection. Each variant is released to complement the other.");
  const fetchContent = useServerFn(getSiteContent);
  const [collections, setCollections] = useState<CollectionSet[]>(DEFAULT_COLLECTIONS);

  useEffect(() => {
    fetchContent({ data: { keys: ["collections.list"] } })
      .then((r) => {
        const list = (r.content as any)?.["collections.list"];
        if (Array.isArray(list)) setCollections(mergeCollections(list));
      })
      .catch(() => {});
  }, [fetchContent]);

  const shown = onShowOnly(collections, useReleased());

  return (
    <SiteShell padTop={false}>
      <PageHero eyebrow={cEyebrow} title={cTitle} subtitle={cSubtitle} media="/media/face-grey.mp4" position="50% 30%" />
      {shown.map((c, i) => <CollectionBlock key={c.slug} collection={c} eager={i === 0} flip={i % 2 === 1} />)}
      {!shown.length && <Releases />}
      <Closing />
    </SiteShell>
  );
}

const STATUS = { showing: "Now showing", next: "Next", atelier: "In the atelier", archived: "Archive" } as const;

function CollectionBlock({ collection: c, eager, flip }: { collection: CollectionSet; eager: boolean; flip: boolean }) {
  return (
    <section className="k-sec" data-tone={flip ? "panel" : "paper"} style={flip ? { background: "var(--panel)" } : undefined}>
      <div className="k-wrap k-half-wide">
        <div className="flex flex-col items-start gap-6">
          <p className="k-mono k-dim">[{c.numeral}] {c.tagline.replace(" — ", ", ")}</p>
          <h2 className="k-h1">{c.name}</h2>
          <p className="k-lead">{c.defaultEditorial.intro}</p>
          <Link to="/collection/$slug" params={{ slug: c.slug }} className="k-btn k-btn-ink">Enter the room <Arrow /></Link>
          {c.variants.length > 0
            ? <div className="mt-auto pt-6 w-full"><VariantStrip collectionSlug={c.slug} variants={c.variants} palette={c.paletteHex} /></div>
            : c.status !== "showing" && <p className="k-small k-muted">In the atelier — variants forthcoming.</p>}
        </div>
        <Link to="/collection/$slug" params={{ slug: c.slug }} className="k-shot aspect-[4/5] lg:aspect-[5/6]" aria-label={`Open ${c.name}`}>
          {c.cover
            ? <img src={c.cover} alt={`${c.name} collection cover`} loading={eager ? "eager" : "lazy"} decoding="async" fetchPriority={eager ? "high" : "auto"} />
            : <PlaceholderArt collection={c} />}
          <span className="k-tag">{STATUS[c.status]}</span>
        </Link>
      </div>
    </section>
  );
}

/** Colour plate for a collection that has no photography yet. */
function PlaceholderArt({ collection: c }: { collection: CollectionSet }) {
  return (
    <div className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${c.paletteHex.length}, 1fr)` }}>
      {c.paletteHex.map((hex) => (
        <div key={hex} style={{ background: hex, color: hex }} className="flex items-end p-4">
          <span className="k-mono" style={{ filter: "invert(1) grayscale(1) contrast(9)" }}>{hex}</span>
        </div>
      ))}
    </div>
  );
}
