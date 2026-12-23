import { whatsappUrl } from "@/lib/whatsapp";
import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useRef, useState } from "react";
import { useReleased } from "@/lib/released";
import { usePageText } from "@/lib/cms/page-content";
import { listJournalPosts } from "@/lib/journal.functions";
import { ThemeSwitch } from "@/components/chrome/theme-switch";
import { Arrow, CopyButton, motionAllowed } from "./bits";
import * as I from "./icons";
import { BASE_INDEX, searchHouse, type Entry, type Kind } from "./search-index";
import { Room } from "./room";

const TABS: { id: Kind | "all"; label: string; Icon: typeof I.All }[] = [
  { id: "all", label: "Everything", Icon: I.All },
  { id: "journal", label: "Journal", Icon: I.Book },
  { id: "house", label: "House", Icon: I.House },
  { id: "help", label: "Help", Icon: I.Mark },
];

const KIND_ICON = { piece: I.Mark, collection: I.Rack, journal: I.Book, house: I.House, help: I.Mark };

const EXAMPLES = ["How do repairs work", "Can KORE be verified", "Can I pass a piece on", "The Circle", "Manifesto"];

/** Digits roll like a counter when the number changes. */
function Rolling({ value }: { value: number }) {
  return (
    <span className="k-roll" aria-hidden>
      {String(value).split("").map((d, i, a) => (
        <span key={a.length - i}><i style={{ transform: `translateY(-${Number(d) * 10}%)` }}>{"0123456789".split("").map((n) => <b key={n}>{n}</b>)}</i></span>
      ))}
    </span>
  );
}

export function Hero({ q, onQuery }: { q?: string; onQuery: () => void }) {
  const title = usePageText("home", "hero.title", "Intelligent casualwear.");
  const sub = usePageText("home", "hero.subhead", "Intelligent wardrobe systems: engineered for the people who already know what they want, and for the ones learning to.");
  const cta = usePageText("home", "hero.cta.primary", "Enter the collection");

  const eyebrow = usePageText("home", "hero.eyebrow", "SS / 26");
  const speak = usePageText("home", "hero.cta.secondary", "Speak to KORE");
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState(EXAMPLES[0]);
  const [touched, setTouched] = useState(false);
  const [tab, setTab] = useState<Kind | "all">("all");
  const [mode, setMode] = useState<"search" | "passport">("search");
  const [code, setCode] = useState("");
  const [index, setIndex] = useState<Entry[]>(BASE_INDEX);
  const example = useRef(0);
  const fetchPosts = useServerFn(listJournalPosts);
  const released = useReleased();

  useEffect(() => {
    fetchPosts({ data: {} })
      .then(({ posts }) => setIndex([
        ...BASE_INDEX,
        ...posts.map((p): Entry => ({ title: p.title, kind: "journal", text: `${p.excerpt} ${p.category} ${(p.tags ?? []).join(" ")}`, to: "/journal/$slug", params: { slug: p.slug }, image: p.cover_url ?? undefined })),
      ]))
      .catch(() => { /* the box still searches everything else */ });
  }, [fetchPosts]);

  // A search from the footer, or a shared link.
  useEffect(() => {
    if (!q) return;
    setTouched(true); setMode("search"); setTab("all"); setQuery(q);
    document.getElementById("ask")?.scrollIntoView({ block: "center" });
  }, [q]);

  // Examples rotate until someone takes over.
  useEffect(() => {
    if (touched || !motionAllowed()) return;
    const t = setInterval(() => {
      example.current = (example.current + 1) % EXAMPLES.length;
      setQuery(EXAMPLES[example.current]);
    }, 5200);
    return () => clearInterval(t);
  }, [touched]);

  const results = useMemo(() => searchHouse([...(released ?? []).map((p): Entry => ({ title: p.name, kind: "piece", text: `${p.story} ${p.fabric}`, to: "/product/$slug", params: { slug: p.slug }, image: p.hero })), ...index], query, tab), [index, released, query, tab]);
  const take = () => { if (!touched) setTouched(true); };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    take();
    if (mode === "passport") {
      if (code.trim()) navigate({ to: "/p/$token", params: { token: code.trim() } });
      return;
    }
    const r = results[0];
    if (r) navigate({ to: r.to as any, params: r.params as any, hash: r.hash });
  };

  return (
    <section className="k-hero" data-tone="brand" data-first>
      <Room />
      <div className="k-wrap k-hero-in">
        <p className="k-mono mb-4">{eyebrow}</p>
        <h1 className="k-h1">{title}</h1>
        <p className="k-body k-hero-sub">{sub}</p>
        <div className="k-hero-cta">
          <Link to="/collection" className="k-btn k-btn-s k-btn-solid">{cta} <Arrow /></Link>
          <a href={whatsappUrl()} target="_blank" rel="noreferrer" className="k-btn k-btn-s k-btn-soft">{speak}</a>
        </div>

        <div className="k-ask" id="ask" onPointerDown={take} onKeyDown={take}>
          <div className="k-ask-tabs" role="group" aria-label="Look in">
            {TABS.map(({ id, label, Icon }) => (
              <button key={id} type="button" aria-pressed={tab === id && mode === "search"} aria-label={label} onClick={() => { setMode("search"); setTab(id); }}>
                <Icon size={14} /><span>{label}</span>
              </button>
            ))}
          </div>
          <form onSubmit={submit} role="search">
            <div className="k-ask-row">
              {mode === "search" ? (
                <input ref={inputRef} key="s" aria-label="Search KORE" value={query} placeholder="Ask KORE anything" onFocus={take} onChange={(e) => { setQuery(e.target.value); if (q) onQuery(); }} maxLength={80} autoComplete="off" enterKeyHint="search" />
              ) : (
                <input ref={inputRef} key="p" aria-label="Piece code" value={code} placeholder="Type the code on your piece, such as KORE-…" onChange={(e) => setCode(e.target.value)} maxLength={64} autoComplete="off" autoCapitalize="characters" enterKeyHint="go" autoFocus />
              )}
              <button type="button" className="k-icon" aria-label="Clear" title="Clear" onClick={() => { setQuery(""); setCode(""); inputRef.current?.focus(); }}><I.Close /></button>
              <button type="button" className="k-icon k-hide-s" aria-label="Try another search" title="Try another search" onClick={() => { example.current = (example.current + 1) % EXAMPLES.length; setMode("search"); setTab("all"); setQuery(EXAMPLES[example.current]); }}><I.Dice /></button>
              <button type="submit" className="k-icon k-icon-brand" aria-label={mode === "search" ? "Open the first result" : "Open the passport"} title={mode === "search" ? "Open the first result" : "Open the passport"}><I.Search /></button>
            </div>
            <p className="k-mono k-dim">{mode === "search" ? "Journal, house and help" : "Every registered piece has its own page"}</p>
            <div className="k-ask-tools">
              <div className="k-seg" role="group" aria-label="Mode">
                <button type="button" aria-pressed={mode === "search"} onClick={() => setMode("search")}>Search</button>
                <button type="button" aria-pressed={mode === "passport"} onClick={() => setMode("passport")}>Passport</button>
              </div>
              <ThemeSwitch className="k-chip" label />
              {mode === "search" && (
                <span className="k-mono k-count" aria-live="polite">
                  <Rolling value={results.length} /><span className="sr-only">{results.length}</span> found
                </span>
              )}
              <CopyButton className="k-icon k-hide-s" label="Copy a link to this search" text={typeof location === "undefined" ? "" : `${location.origin}/?q=${encodeURIComponent(query)}#ask`}><I.LinkIcon /></CopyButton>
              <Link to="/collection" className="k-icon k-hide-s" aria-label="Open the collections" title="Open the collections"><I.Out /></Link>
            </div>
            <div className="k-ask-results">
              {mode === "passport" ? (
                <ol className="k-pass-steps">
                  <li><span>1</span>Find the code on the label or the card that came with your piece.</li>
                  <li><span>2</span>Type it above, or scan the QR code with your phone.</li>
                  <li><span>3</span>See the piece's number, its record and who it is registered to.</li>
                </ol>
              ) : results.length ? (
                <ul key={`${tab}-${query}`}>
                  {results.slice(0, 12).map((r, i) => {
                    const Icon = KIND_ICON[r.kind];
                    return (
                      <li key={r.kind + r.title} style={{ animationDelay: `${Math.min(i, 6) * 35}ms` }}>
                        <Link to={r.to as any} params={r.params as any} hash={r.hash}>
                          <span className="k-fav" style={r.color ? { background: r.color } : undefined}>
                            {r.image ? <img src={r.image} alt="" loading="lazy" /> : r.color ? null : <Icon size={12} />}
                          </span>
                          <span className="k-ask-title">{r.title}</span>
                          <span className="k-mono k-dim">{r.kind}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : tab === "piece" && !released?.length ? (
                <p className="k-ask-none">Nothing has been released yet. Each piece appears here on the day it is.</p>
              ) : tab === "journal" && !index.some((e) => e.kind === "journal") ? (
                <p className="k-ask-none">No journal entries to show yet. <button type="button" onClick={() => setTab("all")}>Search everything</button></p>
              ) : (
                <p className="k-ask-none">Nothing matches that. Try another word, or <Link to="/contact">ask a person</Link>.</p>
              )}
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
