import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { usePageText } from "@/lib/cms/page-content";
import { whatsappUrl } from "@/lib/whatsapp";
import { LazyVideo } from "@/components/chrome/lazy-video";
import { Arrow, motionAllowed } from "./bits";
import { FAQ } from "./faq-data";
import * as I from "./icons";

type Story = { quote: string; who: string; role: string; film: string; name: string; at?: string; to: "/manifesto" | "/atelier" | "/system"; cta: string };

// Words from KORE's own manifesto and founder. No invented customers.
const STORIES: Story[] = [
  { quote: "We couldn't find the right thing to wear. So we started making clothes for the ones who play favourites.", who: "The manifesto", role: "Why KORE began", film: "hero", name: "Seated", at: "50% 22%", to: "/manifesto", cta: "Read the manifesto" },
  { quote: "Your body is the standard. Every cut is precise and made to order.", who: "The manifesto", role: "Principle II", film: "tailor", name: "At the table", at: "50% 40%", to: "/atelier", cta: "Visit the atelier" },
  { quote: "We don't intend to be popular. We want to sell perfectly good clothes that'll last a really long time.", who: "Grey, Izilein", role: "Founder, KORE", film: "walk", name: "On foot", at: "50% 60%", to: "/manifesto", cta: "Read the manifesto" },
  { quote: "All are engineered to last, stubbornly.", who: "The manifesto", role: "Principle I", film: "reel1", name: "Weather", at: "50% 22%", to: "/system", cta: "See the system" },
  { quote: "The customer is the brand. The name is our business.", who: "The manifesto", role: "Principle III", film: "cloth", name: "Under the needle", at: "50% 50%", to: "/system", cta: "See the system" },
  { quote: "Full traceability from fibre to finish.", who: "The manifesto", role: "Principle IV", film: "shears", name: "First cut", at: "50% 45%", to: "/atelier", cta: "Visit the atelier" },
  { quote: "Repair, don't replace. We don't restock, we re-create.", who: "The manifesto", role: "Principle V", film: "reel2", name: "Crossing", at: "50% 20%", to: "/manifesto", cta: "Read the manifesto" },
  { quote: "A KORE damaged product returns home.", who: "The manifesto", role: "Principle V", film: "handstitch", name: "By hand", at: "50% 50%", to: "/manifesto", cta: "Read the manifesto" },
];

function Film({ s, onClose }: { s: Story; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); }, []);
  return (
    <dialog ref={ref} className="k-film" aria-label={`Film: ${s.name}`} onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
      <video src={`/media/${s.film}.mp4`} poster={`/posters/${s.film}.jpg`} autoPlay controls loop muted playsInline />
      <button type="button" className="k-btn k-btn-solid" onClick={() => ref.current?.close()}><I.Close />Close</button>
    </dialog>
  );
}

export function Stories() {
  const title = usePageText("home", "stories.title", "Made for people who play favourites");
  const [i, setI] = useState(0);
  const [film, setFilm] = useState<Story | null>(null);
  const drag = useRef<number | null>(null);
  const n = STORIES.length;
  const go = (d: number) => setI((v) => (v + d + n) % n);
  const s = STORIES[i];

  return (
    <section className="k-sec k-stories" data-tone="paper" aria-roledescription="carousel" aria-label="KORE films">
      <div className="k-wrap">
        <h2 className="k-h1">{title}</h2>
        <Link to="/journal" className="k-btn k-btn-soft">Read the journal <Arrow /></Link>
        <div className="k-story-grid">
          <div className="k-story-text">
            <div key={i} className="k-story-in" aria-live="polite">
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
                  <span className="k-slide-name">{x.name}</span>
                  <button type="button" tabIndex={k === i ? 0 : -1} className="k-btn k-btn-solid" onClick={(e) => { e.stopPropagation(); setI(k); setFilm(x); }}>
                    <svg viewBox="0 0 12 12" width="12" height="12" fill="currentColor" aria-hidden><path d="M2 1v10l9-5z" /></svg>Watch film
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      {film && <Film s={film} onClose={() => setFilm(null)} />}
    </section>
  );
}

// ---------------------------------------------------------------------------

export function Questions({ hash }: { hash?: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const [ask, setAsk] = useState("");
  useEffect(() => {
    const m = hash?.match(/^q-(\d+)$/);
    if (!m) return;
    setOpen(Number(m[1]) - 1);
    document.getElementById(hash!)?.scrollIntoView({ block: "center" });
  }, [hash]);

  return (
    <section className="k-sec k-faq" id="questions" data-tone="paper">
      <div className="k-wrap k-half-wide">
        <h2 className="k-h3">Common questions</h2>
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

const WORDS = ["longer", "daily", "your way", "for life"];
const PARTS = [
  { Icon: I.OuterShirt, name: "Outer shirt" }, { Icon: I.Tee, name: "Inner layer" }, { Icon: I.Trouser, name: "Trouser" }, { Icon: I.Clip, name: "Clip buttons" },
  { Icon: I.Cuff, name: "Round cuffs" }, { Icon: I.Pocket, name: "Hidden pocket" }, { Icon: I.Thread, name: "Mended for life" },
];

export function Closing() {
  const l1 = usePageText("home", "close.line1", "Own fewer clothes.");
  const l2 = usePageText("home", "close.line2", "Wear them");
  const [word, setWord] = useState(WORDS[0]);
  const navigate = useNavigate();

  useEffect(() => {
    if (!motionAllowed()) return;
    let i = 0;
    let len = WORDS[0].length;
    let dir = -1;
    let t: ReturnType<typeof setTimeout>;
    const step = () => {
      len += dir;
      setWord(WORDS[i].slice(0, len));
      let wait = dir > 0 ? 75 : 45;
      if (len === 0) { dir = 1; i = (i + 1) % WORDS.length; wait = 250; }
      else if (dir > 0 && len === WORDS[i].length) { dir = -1; wait = 2600; }
      t = setTimeout(step, wait);
    };
    t = setTimeout(step, 2600);
    return () => clearTimeout(t);
  }, []);

  return (
    <section className="k-closing" data-tone="paper">
      <i className="k-rail k-rail-l" aria-hidden /><i className="k-rail k-rail-r" aria-hidden />
      <div className="k-wrap">
        <div className="k-closing-icons">
          {PARTS.map((p) => (
            <button key={p.name} type="button" aria-label={p.name} onClick={() => navigate({ to: "/", hash: "wardrobe" })}><p.Icon size={32} /><span>{p.name}</span></button>
          ))}
        </div>
        <h2 className="k-h1"><span className="sr-only">{l1} {l2} longer.</span><span aria-hidden>{l1}<br />{l2} <u>{word || "\u200b"}</u><i className="k-caret" /></span></h2>
        <div className="k-row k-mid">
          <Link to="/collection" className="k-btn k-btn-ink">View the collection</Link>
          <Link to="/contact" className="k-btn k-btn-soft">Talk to us</Link>
        </div>
      </div>
    </section>
  );
}
