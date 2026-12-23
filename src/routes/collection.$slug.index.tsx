import { useReleased } from "@/lib/released";
import { createFileRoute, Link, notFound, useNavigate, Navigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { SiteShell } from "@/components/chrome/site-shell";
import { PageHero } from "@/components/chrome/page-hero";
import { Arrow } from "@/components/house/bits";
import {
  DEFAULT_COLLECTIONS, mergeCollections, findCollection, nextCollection,
  type CollectionSet, type CollectionVariant,
} from "@/lib/collections";
import { getSiteContent } from "@/lib/cms.functions";
import { Stagger, StaggerChild } from "@/lib/animation";

export const Route = createFileRoute("/collection/$slug/")({
  component: CollectionPage,
  notFoundComponent: () => (
    <SiteShell>
      <div className="min-h-[60vh] grid place-items-center px-6 text-center">
        <div>
          <p className="k-mono k-dim mb-3">Not found</p>
          <h1 className="k-lead mb-4">No such collection.</h1>
          <Link to="/collection" className="text-accent text-sm">
            Back to gallery
          </Link>
        </div>
      </div>
    </SiteShell>
  ),
  errorComponent: ({ error }) => (
    <SiteShell>
      <div className="min-h-[60vh] grid place-items-center px-6 text-center">
        <div>
          <p className="text-sm text-destructive mb-3">{error?.message ?? "Something went wrong."}</p>
          <Link to="/collection" className="text-accent text-sm">Back to gallery</Link>
        </div>
      </div>
    </SiteShell>
  ),
  beforeLoad: ({ params }) => {
    if (!findCollection(params.slug)) throw notFound();
  },
  head: ({ params }) => {
    const c = findCollection(params.slug);
    return {
      meta: [
        { title: `${c?.name ?? "Collection"} | KORE` },
        { name: "description", content: c?.defaultEditorial.intro?.slice(0, 160) ?? "A KORE collection." },
        { property: "og:title", content: `${c?.name ?? "Collection"} | KORE` },
        { property: "og:description", content: c?.defaultEditorial.intro?.slice(0, 160) ?? "" },
        ...(c?.cover ? [{ property: "og:image", content: c.cover }] : []),
      ],
    };
  },
});

function CollectionPage() {
  const released = useReleased();
  const { slug } = Route.useParams();
  const navigate = useNavigate();
  const fetchContent = useServerFn(getSiteContent);
  const [collections, setCollections] = useState<CollectionSet[]>(DEFAULT_COLLECTIONS);
  const c = findCollection(slug, collections) ?? findCollection(slug)!;
  const next = nextCollection(slug, collections);

  useEffect(() => {
    fetchContent({ data: { keys: ["collections.list"] } })
      .then((r) => {
        const list = (r.content as any)?.["collections.list"];
        if (Array.isArray(list)) setCollections(mergeCollections(list));
      })
      .catch(() => { /* fall back */ });
  }, [fetchContent]);

  const editorial = c.defaultEditorial;

  // Nothing about a collection is shown until one of its pieces is on show.
  if (!released) return <SiteShell><div className="min-h-[70vh]" /></SiteShell>;
  if (!released.some((p) => p.collection === slug)) return <Navigate to="/collection" replace />;

  return (
    <SiteShell padTop={false}>
      <PageHero eyebrow={editorial.dates.replace(" — ", " to ")} title={c.name} subtitle={editorial.intro} media={c.cover} position="50% 14%">
        <div className="flex flex-wrap gap-0.5" role="group" aria-label="Collections">
          {collections.map((other) => (
            <button
              key={other.slug}
              type="button"
              aria-pressed={other.slug === slug}
              onClick={() => navigate({ to: "/collection/$slug", params: { slug: other.slug } })}
              className={other.slug === slug ? "k-btn k-btn-s k-btn-solid" : "k-btn k-btn-s k-btn-soft"}
            >
              {other.name}
            </button>
          ))}
        </div>
      </PageHero>

      <section className="k-sec" data-tone="paper">
        <div className="k-wrap">
          <h2 className="k-h1">{c.variants.length ? `Inside ${c.name}` : "In the atelier"}</h2>
          {c.variants.length === 0 ? (
            <p className="k-lead mt-6 max-w-[560px]">{c.name} is being constructed. Pattern, fabric and fit are still being resolved.</p>
          ) : (
            <Stagger className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-12">
              {c.variants.map((v) => (
                <StaggerChild key={v.slug}><VariantTile collectionSlug={slug} variant={v} palette={c.paletteHex} /></StaggerChild>
              ))}
            </Stagger>
          )}
          <div className="k-rows mt-24">
            <div><span className="k-mono">[I]</span><h2 className="k-h3">Materials</h2><p className="k-body k-muted">{editorial.materials}</p></div>
            <div><span className="k-mono">[II]</span><h2 className="k-h3">Construction</h2><p className="k-body k-muted">{editorial.construction}</p></div>
          </div>
        </div>
      </section>

      {next && (
        <section className="k-sec" data-tone="panel" style={{ background: "var(--panel)" }}>
          <div className="k-wrap">
            <p className="k-mono k-dim">Next chapter</p>
            <h2 className="k-h1 mt-6">{next.name}</h2>
            <Link to="/collection/$slug" params={{ slug: next.slug }} className="k-btn k-btn-ink mt-8">Open {next.name} <Arrow /></Link>
          </div>
        </section>
      )}
    </SiteShell>
  );
}

const STATUS = { showing: "Now showing", next: "Next", atelier: "In the atelier", archived: "Archive" } as const;

function VariantTile({ collectionSlug, variant: v, palette }: { collectionSlug: string; variant: CollectionVariant; palette: string[] }) {
  return (
    <Link to="/collection/$slug/$variant" params={{ slug: collectionSlug, variant: v.slug }} className="group block">
      <span className="k-shot aspect-[4/5]">
        {v.cover ? <img src={v.cover} alt={v.name} loading="lazy" decoding="async" /> : (
          <span className="absolute inset-0 flex">{palette.map((hex) => <i key={hex} className="flex-1" style={{ background: hex }} />)}</span>
        )}
        <span className="k-tag">{STATUS[v.status]}</span>
      </span>
      <span className="mt-4 flex items-center justify-between gap-4"><span className="k-h3">{v.name}</span><Arrow /></span>
      {v.story && <span className="k-small k-muted mt-2 block max-w-[560px]">{v.story}</span>}
    </Link>
  );
}
