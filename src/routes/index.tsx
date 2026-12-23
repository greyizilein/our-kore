import { createFileRoute, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { SiteShell } from "@/components/chrome/site-shell";
import { Hero } from "@/components/house/hero";
import { Doors, Features, Promises, Wardrobe } from "@/components/house/sections";
import { Architecture, Proof } from "@/components/house/intelligence";
import { Releases } from "@/components/house/releases";
import { Kept } from "@/components/house/charts";
import { Closing, Questions, Stories } from "@/components/house/stories";

export const Route = createFileRoute("/")({
  validateSearch: (s: Record<string, unknown>): { q?: string } => {
    const q = typeof s.q === "string" || typeof s.q === "number" ? String(s.q).slice(0, 80) : "";
    return q ? { q } : {};
  },
  component: Home,
  head: () => ({
    meta: [
      { title: "KORE | Intelligent casualwear, made to order" },
      { name: "description", content: "KORE designs intelligent casualwear in small collections. Every piece is made to order, mended for life and built to be kept." },
    ],
  }),
});

function Home() {
  const { q } = Route.useSearch();
  const { hash } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (hash === "wardrobe") document.getElementById(hash)?.scrollIntoView({ block: "start" });
  }, [hash]);

  return (
    <SiteShell padTop={false} home>
      <Hero q={q} onQuery={() => navigate({ to: "/", search: {}, replace: true, resetScroll: false })} />
      <Releases />
      <Doors />
      <Wardrobe />
      <Features />
      <Architecture />
      <Promises />
      <Proof />
      <Kept />
      <Stories />
      <Questions hash={hash} />
      <Closing />
    </SiteShell>
  );
}
