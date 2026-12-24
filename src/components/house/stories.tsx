import { Link, useNavigate } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { usePageText } from "@/lib/cms/page-content";
import { whatsappUrl } from "@/lib/whatsapp";
import { LazyVideo } from "@/components/chrome/lazy-video";
import { Arrow, motionAllowed, useOnScreen } from "./bits";
import { FAQ } from "./faq-data";
import * as I from "./icons";

const HouseCard = lazy(() => import("@/components/registry/house-card"));

type Story = { quote: string; who: string; role: string; film: string; at?: string; to: "/manifesto" | "/system"; cta: string };

const STORIES: Story[] = [
  { quote: "Worth is derived from fit, material intelligence, construction, functional utility, and the KORE experience of ownership. Only 1 out of every 44 million people on Earth will ever own KORE, and we're fine with that. We don't intend to be popular; we want to sell perfectly good clothes that'll last a really long time.", who: "Grey, Izilein", role: "Founder, KORE", film: "hero", at: "50% 22%", to: "/manifesto", cta: "Read Manifesto" },
  { quote: "We started KORE because we couldn't find the right thing to wear.", who: "The KORE Manifesto", role: "Five principles", film: "face-grey", at: "50% 40%", to: "/manifesto", cta: "Read Manifesto" },
  { quote: "Every cut is precise and made to order. It fits. It's balanced. It feels so... so... very cool.", who: "Your body is the standard", role: "Principle II", film: "reel1", at: "50% 40%", to: "/system", cta: "The System" },
  { quote: "We release outfits in collections with minimal choice variants. All are engineered to last, stubbornly.", who: "Less, is more", role: "Principle I", film: "walk", at: "50% 22%", to: "/system", cta: "The System" },
  { quote: "Long-staple fibres, mineral dyes, parts that patinas. The customer is the brand. The name is our business.", who: "Real Material Intelligence", role: "Principle III", film: "face-studio", at: "60% 30%", to: "/system", cta: "The System" },
  { quote: "We favour new artists, a few named ateliers, and provide you full traceability from fibre to finish.", who: "Transparent Processes", role: "Principle IV", film: "face-yellow", at: "50% 60%", to: "/system", cta: "The System" },
  { quote: "Lifetime mending. We don't restock, we re-create. A KORE damaged product returns home.", who: "Repair, don't replace", role: "Principle V", film: "face-man", at: "50% 70%", to: "/manifesto", cta: "Read Manifesto" },
  { quote: "KORE is ushering in a new era of ownership. Once you own your KORE, no one else will ever own an identical KORE product.", who: "Ownership", role: "The KORE passport", film: "reel2", at: "50% 40%", to: "/system", cta: "The System" },
];

export function Stories() {
  const title = usePageText("home", "stories.title", "The KORE films");
  const [i, setI] = useState(0);
  const [ref, onScreen] = useOnScreen<HTMLElement>("-20% 0px");
  // The reel moves on by itself. It waits while someone is pointing at it or tabbing through it.
  const [held, setHeld] = useState(false);
  const drag = useRef<number | null>(null);
  const n = STORIES.length;
  const go = (d: number) => setI((v) => (v + d + n) % n);
  const s = STORIES[i];

  useEffect(() => {
    if (!onScreen || held || !motionAllowed()) return;
    const t = setTimeout(() => setI((v) => (v + 1) % n), 7000);
    return () => clearTimeout(t);
  }, [i, onScreen, held, n]);

  return (
    <section
      ref={ref}
      className="k-sec k-stories"
      data-tone="paper"
      aria-roledescription="carousel"
      aria-label="KORE films"
      onFocus={(e) => { if (e.target.matches(":focus-visible")) setHeld(true); }}
      onBlur={() => setHeld(false)}
    >
      <div className="k-wrap">
        <h2 className="k-h1">{title}</h2>
        <Link to="/journal" className="k-btn k-btn-soft">The Journal <Arrow /></Link>
        <div className="k-story-grid" onPointerEnter={(e) => { if (e.pointerType === "mouse") setHeld(true); }} onPointerLeave={() => setHeld(false)}>
          <div className="k-story-text">
            <div key={i} className="k-story-in" aria-live={held ? "polite" : "off"}>
              <blockquote className="k-lead">“{s.quote}”</blockquote>
              <p className="k-by"><img src={`/posters/${s.film}.jpg`} alt="" loading="lazy" /><span>{s.who}<small>{s.role}</small></span></p>
              <Link to={s.to} className="k-btn k-btn-soft">{s.cta} <Arrow /></Link>
            </div>
            <div className="k-story-nav">
              <div>
                <button type="button" className="k-icon" aria-label="Previous film" onClick={() => go(-1)}><svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" aria-hidden><path d="M10 3 5 8l5 5" /></svg></button>
                <button type="button" className="k-icon" aria-label="Next film" onClick={() => go(1)}><svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" aria-hidden><path d="m6 3 5 5-5 5" /></svg></button>
              </div>
              <span className="k-mono">{String(i + 1).padStart(2, "0")}/{String(n).padStart(2, "0")}</span>
            </div>
          </div>
          <div
            className="k-reel"
            onPointerDown={(e) => { drag.current = e.clientX; }}
            onPointerUp={(e) => { const d = e.clientX - (drag.current ?? e.clientX); drag.current = null; if (Math.abs(d) > 50) go(d < 0 ? 1 : -1); }}
          >
            <div className="k-reel-track" style={{ "--at": i } as React.CSSProperties}>
              {STORIES.map((x, k) => (
                <div key={x.film} className="k-slide" data-on={k === i || undefined} onClick={() => { if (k !== i) setI(k); }}>
                  {k === i
                    ? <LazyVideo src={`/media/${x.film}.mp4`} className="k-slide-media" position={x.at} />
                    : <img src={`/posters/${x.film}.jpg`} alt="" loading="lazy" className="k-slide-media" style={{ objectPosition: x.at }} />}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------

export function Questions({ hash }: { hash?: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const [ask, setAsk] = useState("");
  // Drawn in the browser only: the card is painted on a canvas.
  const [drawn, setDrawn] = useState(false);
  useEffect(() => setDrawn(true), []);
  useEffect(() => {
    const m = hash?.match(/^q-(\d+)$/);
    if (!m) return;
    setOpen(Number(m[1]) - 1);
    document.getElementById(hash!)?.scrollIntoView({ block: "center" });
  }, [hash]);

  return (
    <section className="k-sec k-faq" id="questions" data-tone="paper">
      <div className="k-wrap k-half-wide">
        <div>
          <h2 className="k-h3">Common questions</h2>
          {drawn && <Suspense fallback={null}><HouseCard /></Suspense>}
        </div>
        <div className="k-faq-list">
          {FAQ.map((f, i) => (
            <div key={f.q} id={`q-${i + 1}`} data-open={open === i || undefined}>
              <h3><button type="button" aria-expanded={open === i} aria-controls={`a-${i + 1}`} onClick={() => setOpen(open === i ? null : i)}>{f.q}<I.Plus /></button></h3>
              <div className="k-fold" id={`a-${i + 1}`}><div inert={open !== i}>
                <p>{f.a} <Link to={f.link.to as any} params={f.link.params as any}>{f.link.label}</Link></p>
              </div></div>
            </div>
          ))}
          <form onSubmit={(e) => { e.preventDefault(); if (ask.trim()) window.open(whatsappUrl(`Hi KORE, a question: ${ask.trim()}`), "_blank", "noopener"); }}>
            <input aria-label="Ask KORE a question on WhatsApp" placeholder="Ask us anything else on WhatsApp" value={ask} onChange={(e) => setAsk(e.target.value)} maxLength={300} enterKeyHint="send" />
            <button type="submit" aria-label="Send on WhatsApp"><Arrow /></button>
          </form>
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------

const PARTS = [
  { Icon: I.Mark, name: "Intelligent" }, { Icon: I.Tape, name: "Engineered" }, { Icon: I.Thread, name: "Luxurious" }, { Icon: I.Grid4, name: "Modular layering" },
  { Icon: I.Weave, name: "Architectural cut" }, { Icon: I.Rack, name: "Wardrobe systems" }, { Icon: I.House, name: "Limited production" },
];

export function Closing() {
  const eyebrow = usePageText("home", "membership.eyebrow", "Membership");
  const title = usePageText("home", "membership.title", "For the wardrobe you'll keep ten years.");
  const body = usePageText("home", "membership.body", "Members access new collections, discounted repairs, recraftings upon damage, and access to special editions ever open to a global 25-member circle. All in fit sizes, personal preferences and the KORE-class taste.");
  const cta = usePageText("home", "membership.cta", "Become a member");
  const speak = usePageText("home", "hero.cta.secondary", "Speak to KORE");
  // The last two words type themselves once the section is reached.
  const cut = title.split(" ").slice(0, -2).join(" ");
  const end = title.split(" ").slice(-2).join(" ");
  const [typed, setTyped] = useState(end.length);
  const [ref, on] = useOnScreen<HTMLElement>("-10% 0px");
  const navigate = useNavigate();

  useEffect(() => {
    if (!on || !motionAllowed()) return;
    let n = 0;
    setTyped(0);
    const t = setInterval(() => { n += 1; setTyped(n); if (n >= end.length) clearInterval(t); }, 75);
    return () => { clearInterval(t); setTyped(end.length); };
  }, [on, end]);

  return (
    <section className="k-closing" data-tone="paper" ref={ref}>
      <i className="k-rail k-rail-l" aria-hidden /><i className="k-rail k-rail-r" aria-hidden />
      <div className="k-wrap">
        <div className="k-closing-icons">
          {PARTS.map((p) => (
            <button key={p.name} type="button" aria-label={p.name} onClick={() => navigate({ to: "/", hash: "wardrobe" })}><p.Icon size={32} /><span>{p.name}</span></button>
          ))}
        </div>
        <p className="k-mono k-dim mb-4">{eyebrow}</p>
        <h2 className="k-h1"><span className="sr-only">{title}</span><span aria-hidden>{cut}<br /><u>{end.slice(0, typed) || "\u200b"}</u><i className="k-caret" /></span></h2>
        <p className="k-lead max-w-[720px] mx-auto">{body}</p>
        <div className="k-row k-mid">
          <Link to="/membership" className="k-btn k-btn-ink">{cta}</Link>
          <a href={whatsappUrl()} target="_blank" rel="noreferrer" className="k-btn k-btn-soft">{speak}</a>
        </div>
      </div>
    </section>
  );
}
