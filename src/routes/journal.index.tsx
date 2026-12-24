import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { SiteShell } from "@/components/chrome/site-shell";
import { PageHero } from "@/components/chrome/page-hero";
import { listJournalPosts, type JournalPost } from "@/lib/journal.functions";
import { Arrow } from "@/components/house/bits";
import { usePageText } from "@/lib/cms/page-content";

export const Route = createFileRoute("/journal/")({
  component: Page,
  head: () => ({
    meta: [
      { title: "Journal | KORE" },
      { name: "description", content: "Notes from the atelier, the road, and the cutting room floor." },
    ],
  }),
});

function fmtDate(s: string | null) {
  if (!s) return "";
  return new Date(s).toLocaleDateString(undefined, { month: "short", year: "numeric" });
}

function Page() {
  const [posts, setPosts] = useState<JournalPost[] | null>(null);
  useEffect(() => { listJournalPosts({ data: {} as any }).then((r) => setPosts(r.posts)).catch(() => setPosts([])); }, []);

  const feature = posts?.[0];
  const rest = posts?.slice(1) ?? [];

  const jEyebrow = usePageText("journal", "hero.eyebrow", "The Journal");
  const jTitle   = usePageText("journal", "hero.title",   "Notes from the atelier.");

  return (
    <SiteShell padTop={false}>
      <PageHero eyebrow={jEyebrow} title={jTitle} media="/media/face-grey.mp4" position="50% 50%" />
      <section className="k-sec" data-tone="paper">
        <div className="k-wrap">
          {posts === null && <p className="k-body k-muted" role="status">Loading the journal</p>}
          {posts !== null && posts.length === 0 && (
            <div className="grid gap-4 max-w-[560px]">
              <h2 className="k-h1">The Journal is being written.</h2>
              <p className="k-body k-muted">First notes publish soon.</p>
            </div>
          )}
          {feature && (
            <Link to="/journal/$slug" params={{ slug: feature.slug }} className="k-half-wide mb-24">
              <span className="flex flex-col items-start gap-6">
                <span className="k-mono k-dim">{feature.category} · {fmtDate(feature.published_at)}</span>
                <span className="k-h1">{feature.title}</span>
                <span className="k-lead">{feature.excerpt}</span>
                <span className="k-btn k-btn-soft">Read essay <Arrow /></span>
              </span>
              <span className="k-shot aspect-[16/10]">{feature.cover_url && <img src={feature.cover_url} alt="" />}</span>
            </Link>
          )}
          {rest.length > 0 && (
            <div className="k-cards">
              {rest.map((p) => (
                <Link key={p.slug} to="/journal/$slug" params={{ slug: p.slug }}>
                  <span className="k-shot w-full aspect-[4/3]">{p.cover_url && <img src={p.cover_url} alt="" loading="lazy" />}</span>
                  <span className="k-mono k-dim">{p.category} · {fmtDate(p.published_at)}</span>
                  <span className="k-lead !mt-0">{p.title}</span>
                  <span className="k-small k-muted">{p.excerpt}</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
    </SiteShell>
  );
}
