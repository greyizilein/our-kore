import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { SiteShell } from "@/components/chrome/site-shell";
import { useAuth } from "@/lib/auth/auth-context";
import { useTheme, type Typeface } from "@/lib/theme/theme-context";
import { ThemePanelBody } from "@/components/chrome/theme-switch";
import { supabase } from "@/integrations/kore-supabase/client";
import { verifyMemberCode, adminWhoAmI, uploadAvatar } from "@/lib/admin.functions";
import { getMyCard } from "@/lib/members.functions";
import { getActiveAnnouncements, markAllAnnouncementsRead } from "@/lib/cms.functions";
import { cn } from "@/lib/utils";
import { useSaved, saved, enrichSaved } from "@/lib/saved-store";
import { formatPrice } from "@/lib/products";
import { ConciergePanel } from "@/components/registry/concierge";
import { MyCardPanel } from "@/components/registry/my-card";
import { MyFitPanel } from "@/components/registry/my-fit";
import { MyOrdersPanel } from "@/components/registry/my-orders";
import { MyPiecesPanel } from "@/components/registry/my-pieces";

export const Route = createFileRoute("/_authenticated/dashboard")({
  validateSearch: (search: Record<string, unknown>): { panel?: Panel } =>
    NAV.some((n) => n.id === search.panel) ? { panel: search.panel as Panel } : {},
  component: Dashboard,
  head: () => ({ meta: [{ title: "My Space | KORE" }] }),
});

type Panel = "pieces" | "card" | "concierge" | "overview" | "fit" | "orders" | "saved" | "theme" | "account" | "piece";

const NAV: { id: Panel; label: string; icon: string; section: string }[] = [
  { id: "card",     label: "My ID Card",     icon: "▣",  section: "Registry" },
  { id: "pieces",   label: "My Pieces",   icon: "▤",  section: "Registry" },
  { id: "piece",    label: "Add with a code", icon: "＋", section: "Registry" },
  { id: "concierge", label: "Concierge",  icon: "✦",  section: "Registry" },
  { id: "overview", label: "Overview",    icon: "◈",  section: "My Space" },
  { id: "fit",      label: "Fit Studio",  icon: "◎",  section: "My Space" },
  { id: "orders",   label: "My Orders",   icon: "◻",  section: "My Space" },
  { id: "saved",    label: "Saved Pieces",icon: "◇",  section: "My Space" },
  { id: "theme",    label: "Theme",       icon: "◑",  section: "Preferences" },
  { id: "account",  label: "Account",     icon: "◯",  section: "Preferences" },
];

interface Profile {
  id: string;
  full_name: string | null;
  phone: string | null;
  avatar_url?: string | null;
  fit_size?: string | null;
  fit_chest?: number | null;
  fit_waist?: number | null;
  fit_hips?: number | null;
  fit_inseam?: number | null;
  fit_shoulder?: number | null;
  fit_height?: number | null;
  fit_notes?: string | null;
  agent_name?: string | null;
  agent_style?: string | null;
}

function Dashboard() {
  const { user, session, signOut } = useAuth();
  const navigate = useNavigate();
  const theme = useTheme();
  const { panel: initialPanel } = Route.useSearch();
  const panel: Panel = initialPanel ?? "card";
  const setPanel = (id: Panel) => { navigate({ to: "/dashboard", search: { panel: id } }); };
  const [profile, setProfile] = useState<Profile | null>(null);
  const [orderCount, setOrderCount] = useState(0);
  const [tier, setTier] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [notices, setNotices] = useState<{ items: any[]; unread: number }>({ items: [], unread: 0 });
  const [showNotices, setShowNotices] = useState(false);
  const savedItems = useSaved();
  const enrichedSaved = enrichSaved(savedItems);
  const whoAmI = useServerFn(adminWhoAmI);
  const fetchNotices = useServerFn(getActiveAnnouncements);
  const markRead = useServerFn(markAllAnnouncementsRead);
  const doUploadAvatar = useServerFn(uploadAvatar);

  useEffect(() => {
    if (!user) return;
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle()
      .then(({ data }) => {
        const row = (data ?? { id: user.id, full_name: null, phone: null }) as Profile;
        // A name given at sign-up counts until it is changed here or on the card.
        setProfile({ ...row, full_name: row.full_name || (user.user_metadata?.full_name as string | undefined) || null });
      });
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("user_id", user.id)
      .then(({ count }) => setOrderCount(count ?? 0));
    getMyCard({ data: { token: session?.access_token ?? "" } }).then((c) => setTier(c.tier)).catch(() => {});
  }, [user]);

  useEffect(() => {
    const token = session?.access_token;
    if (!token) return;
    whoAmI({ data: { token } }).then((r) => setIsAdmin(!!r.admin)).catch(() => setIsAdmin(false));
  }, [whoAmI, session?.access_token]);

  useEffect(() => {
    const token = session?.access_token;
    if (!token) return;
    fetchNotices({ data: { token } })
      .then((r) => setNotices({ items: r.announcements, unread: r.unread }))
      .catch(() => { /* table may not exist yet */ });
  }, [fetchNotices, session?.access_token]);

  const openNotices = async () => {
    setShowNotices(true);
    const token = session?.access_token;
    if (token && notices.unread > 0) {
      try { await markRead({ data: { token } }); setNotices((n) => ({ ...n, unread: 0 })); } catch { /* noop */ }
    }
  };

  const flash = (m: string) => { setToast(m); setTimeout(() => setToast(null), 2200); };

  const onSignOut = async () => { await signOut(); navigate({ to: "/" }); };

  const update = async (patch: Partial<Profile>) => {
    if (!user) return;
    const row = { id: user.id, ...patch };
    const { error } = await supabase.from("profiles").upsert(row, { onConflict: "id" });
    if (error) { flash(error.message); return; }
    setProfile((p) => ({ ...(p ?? { id: user.id, full_name: null, phone: null }), ...patch }));
    flash("Saved");
  };

  const handleAvatarUpload = async (file: File) => {
    const token = session?.access_token;
    if (!token) return;
    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf);
    let binary = "";
    const CHUNK = 8192;
    for (let i = 0; i < bytes.length; i += CHUNK) {
      binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
    }
    const b64 = btoa(binary);
    try {
      const res = await doUploadAvatar({ data: { token, filename: file.name, data_base64: b64, content_type: file.type } });
      setProfile((p) => ({ ...(p ?? { id: user!.id, full_name: null, phone: null }), avatar_url: res.url }));
      await supabase.auth.refreshSession();
      flash("Avatar updated");
    } catch (e: any) {
      flash(e.message ?? "Upload failed");
    }
  };

  const avatarUrl = profile?.avatar_url || (user?.user_metadata?.avatar_url as string | undefined);
  const name = profile?.full_name?.split(" ")[0] || user?.email?.split("@")[0] || "Member";
  const initial = (name[0] || "K").toUpperCase();

  return (
    <SiteShell padTop={false}>
      <div className="grid md:grid-cols-[260px_minmax(0,1fr)] min-h-[100svh] pt-14 overflow-x-hidden">
        {/* SIDEBAR */}
        <aside className="hidden md:flex flex-col border-r border-border bg-muted/20 sticky top-14 h-[calc(100svh-3.5rem)] overflow-y-auto">
          <div className="px-7 py-7 ">
            <div className="font-display text-xl">KORE</div>
            <div className="k-mono k-dim mt-1">My Space</div>
          </div>
          <div className="px-7 py-5  flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-accent text-accent-foreground grid place-items-center font-display overflow-hidden flex-shrink-0">
              {avatarUrl
                ? <img src={avatarUrl} alt={name} className="h-full w-full object-cover" />
                : initial}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm truncate">{profile?.full_name || name}</div>
              <div className="k-mono k-dim flex items-center gap-2">
                Member
                {isAdmin && (
                  <Link to="/admin" className="px-1.5 py-0.5 border border-accent text-accent hover:bg-accent hover:text-accent-foreground transition-colors text-[9px]">ADMIN</Link>
                )}
              </div>
            </div>
            <NotifBell unread={notices.unread} onClick={openNotices} />
          </div>

          <nav className="flex-1 py-4">
            {NAV.map((item, i) => {
              const showHeader = i === 0 || NAV[i - 1].section !== item.section;
              return (
                <div key={item.id}>
                  {showHeader && (
                    <p className="k-mono px-7 pt-4 pb-2 k-dim">
                      {item.section}
                    </p>
                  )}
                  <button
                    onClick={() => setPanel(item.id)}
                    className={cn(
                      "k-mono w-full flex items-center gap-3 px-7 py-2.5 transition-colors text-left",
                      panel === item.id
                        ? "text-accent border-l-2 border-accent bg-muted/40"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted/30",
                    )}
                  >
                    <span>{item.icon}</span> {item.label}
                  </button>
                </div>
              );
            })}
          </nav>
          <div className="px-7 py-5  space-y-2">
            {isAdmin && (
              <Link to="/admin" className="k-mono block text-accent hover:text-foreground">⌬ Atelier console</Link>
            )}
            <Link to="/" className="k-mono block text-muted-foreground hover:text-foreground">Back to site</Link>
            <button onClick={onSignOut} className="k-mono text-muted-foreground hover:text-accent">Sign out</button>
          </div>
        </aside>

        {/* MAIN */}
        <main className="flex flex-col min-w-0 overflow-x-hidden">
          {/* Mobile header — avatar + admin badge */}
          <div className="md:hidden flex items-center gap-3 px-4 py-3 ">
            <div className="h-9 w-9 rounded-full bg-accent text-accent-foreground grid place-items-center font-display text-sm overflow-hidden flex-shrink-0">
              {avatarUrl
                ? <img src={avatarUrl} alt={name} className="h-full w-full object-cover" />
                : initial}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm truncate">{profile?.full_name || name}</div>
              <div className="k-mono k-dim">Member</div>
            </div>
            <NotifBell unread={notices.unread} onClick={openNotices} />
            {isAdmin && (
              <Link to="/admin" className="k-mono px-2 py-1 border border-accent k-dim">⌬ Admin</Link>
            )}
          </div>

          {/* Mobile nav pills */}
          <div className="md:hidden flex gap-2 overflow-x-auto px-4 py-3  scrollbar-none max-w-[100vw]">
            {NAV.map((n) => (
              <button key={n.id} onClick={() => setPanel(n.id)}
                className={cn(
                  "k-mono px-3 py-1.5 whitespace-nowrap border",
                  panel === n.id ? "border-accent text-accent" : "border-border text-muted-foreground",
                )}>
                {n.label}
              </button>
            ))}
          </div>

          <div className="px-3 sm:px-6 md:px-10 py-5 md:py-10 max-w-5xl w-full min-w-0 overflow-hidden">
            {panel === "pieces" && (
              <MyPiecesPanel token={session?.access_token ?? ""} />
            )}
            {panel === "card" && <MyCardPanel token={session?.access_token ?? ""} />}
            {panel === "concierge" && <ConciergePanel token={session?.access_token} />}
            {panel === "piece" && (
              <MemberPiecePanel token={session?.access_token ?? ""} />
            )}

            {panel === "overview" && (
              <Section eyebrow="Dashboard" title={<>Welcome, {name}</>} sub={user?.email ?? ""}>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-px bg-border">
                  <button onClick={() => setPanel("orders")} className="text-left hover:bg-muted/40 transition-colors">
                    <Card label="Orders" value={String(orderCount)} sub="Total placed" />
                  </button>
                  <button onClick={() => setPanel("account")} className="text-left hover:bg-muted/40 transition-colors">
                    <Card label="Tier" value={tier ?? "Free"} sub="Current plan" />
                  </button>
                  <button onClick={() => setPanel("fit")} className="text-left hover:bg-muted/40 transition-colors">
                    <Card label="Fit Profile" value={profile?.fit_size ?? "—"} sub="Standard size" />
                  </button>
                </div>
                {orderCount === 0 && enrichedSaved.length === 0 && (
                  <div className="mt-10 text-sm text-muted-foreground">
                    No activity yet.{" "}
                    <Link to="/collection" className="text-accent border-b border-accent/30 hover:border-accent">Start by exploring the collection</Link>
                  </div>
                )}
                {enrichedSaved.length > 0 && (
                  <div className="mt-10">
                    <p className="k-mono k-dim mb-4">
                      Saved pieces — <button onClick={() => setPanel("saved")} className="text-accent hover:underline">view all</button>
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {enrichedSaved.slice(0, 3).map((s) => (
                        <Link key={`${s.slug}-${s.size}-${s.color}`} to="/product/$slug" params={{ slug: s.slug }} className="group block">
                          <div className="relative aspect-[3/4] bg-muted/30 overflow-hidden">
                            <img src={s.product.images[0]} alt={s.product.name} className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
                          </div>
                          <p className="mt-2 text-xs font-display truncate">{s.product.name}</p>
                          <p className="text-[10px] text-muted-foreground">{s.color} · {s.size}</p>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </Section>
            )}

            {panel === "fit" && (
              <MyFitPanel token={session?.access_token ?? ""} />
            )}

            {panel === "orders" && (
              <MyOrdersPanel token={session?.access_token ?? ""} />
            )}

            {panel === "saved" && (
              <Section eyebrow="Saved Pieces" title={<>My Wishlist</>}>
                {enrichedSaved.length === 0 ? (
                  <Empty icon="◇" title="Nothing saved yet" cta={{ to: "/collection", label: "Browse collection" }} />
                ) : (
                  <div className="space-y-px bg-border">
                    {enrichedSaved.map((s, ix) => (
                      <div key={`${s.slug}-${s.size}-${s.color}`} className="bg-background flex items-center gap-4 px-5 py-4">
                        <Link to="/product/$slug" params={{ slug: s.slug }} className="relative w-14 aspect-[3/4] shrink-0 overflow-hidden bg-muted/30 block">
                          <img src={s.product.images[0]} alt={s.product.name} className="absolute inset-0 h-full w-full object-cover" />
                        </Link>
                        <div className="flex-1 min-w-0">
                          <Link to="/product/$slug" params={{ slug: s.slug }} className="font-display text-base hover:text-accent transition-colors">
                            {s.product.name}
                          </Link>
                          <p className="text-xs text-muted-foreground mt-0.5">{s.color} · {s.size}</p>
                          <p className="text-xs tabular-nums mt-1">{formatPrice(s.product.price, s.product.currency)}</p>
                        </div>
                        <button
                          onClick={() => saved.remove(ix)}
                          className="k-mono text-muted-foreground hover:text-destructive transition-colors shrink-0"
                          aria-label="Remove"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </Section>
            )}


            {panel === "theme" && (
              <ThemePanel theme={theme} flash={flash} />
            )}

            {panel === "account" && (
              <AccountPanel profile={profile} email={user?.email} avatarUrl={avatarUrl} onSave={update} onSignOut={onSignOut} onAvatarUpload={handleAvatarUpload} />
            )}
          </div>
        </main>
      </div>

      {toast && (
        <div role="status" className="k-btn k-btn-ink fixed bottom-6 left-1/2 -translate-x-1/2 z-50">
          {toast}
        </div>
      )}

      {showNotices && (
        <NoticeDrawer items={notices.items} onClose={() => setShowNotices(false)} />
      )}
    </SiteShell>
  );
}

function NotifBell({ unread, onClick }: { unread: number; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-label="Notifications"
      className="relative h-9 w-9 grid place-items-center bg-foreground/[0.07] hover:border-accent hover:text-accent transition-colors text-sm"
    >
      ✦
      {unread > 0 && (
        <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 bg-accent text-accent-foreground text-[9px] font-mono leading-4 text-center rounded-full">
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </button>
  );
}

function NoticeDrawer({ items, onClose }: { items: any[]; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex justify-end" onClick={onClose}>
      <div className="absolute inset-0 bg-background/70 backdrop-blur-sm" />
      <aside
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md h-full bg-background border-l border-border overflow-y-auto"
      >
        <div className="flex items-center justify-between px-6 py-5 ">
          <div>
            <p className="k-mono k-dim">Notices</p>
            <h3 className="font-display text-xl">From the atelier</h3>
          </div>
          <button onClick={onClose} className="k-mono text-muted-foreground hover:text-foreground">Close</button>
        </div>
        {items.length === 0 ? (
          <div className="px-6 py-16 text-center text-sm text-muted-foreground">No notices.</div>
        ) : (
          <ul className="space-y-2">
            {items.map((n: any) => (
              <li key={n.id} className="px-6 py-5">
                <p className="k-mono k-dim">
                  {n.published_at ? new Date(n.published_at).toLocaleDateString() : ""} · {n.audience}
                </p>
                <p className="font-display text-base mt-1">{n.title}</p>
                {n.body && <p className="text-sm text-muted-foreground mt-2 whitespace-pre-wrap leading-relaxed">{n.body}</p>}
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Member Piece Panel
// ---------------------------------------------------------------------------

type PieceResult = { piece: any };

function MemberPiecePanel({ token }: { token: string }) {
  const verify = useServerFn(verifyMemberCode);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PieceResult | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const r = await verify({ data: { token, code } });
      setResult(r as PieceResult);
    } catch (err: any) {
      setError(err.message ?? "Verification failed.");
    } finally {
      setLoading(false);
    }
  };

  const reset = () => { setResult(null); setCode(""); setError(null); };

  if (!result) {
    return (
      <Section eyebrow="My Piece" title={<>Member Record</>} sub="Enter the private code from your owner card. It works once and links the piece to you.">
        <form onSubmit={submit} className="max-w-md space-y-4">
          <div className="space-y-2">
            <label className="k-mono k-dim">
              Piece Code
            </label>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="e.g. 7F3K-9QWX-2M4T-8H5R"
              className="k-btn k-btn-soft w-full"
              autoCapitalize="characters"
            />
            <p className="text-[10px] tracking-[0.15em] text-muted-foreground">
              Found on the owner card inside your box.
            </p>
          </div>
          {error && (
            <p className="text-xs text-destructive tracking-[0.1em]">{error}</p>
          )}
          <button
            type="submit"
            disabled={loading || !code.trim()}
            className="k-btn k-btn-ink disabled:opacity-40"
          >
            {loading ? "Verifying…" : "Unlock piece record"}
          </button>
        </form>
      </Section>
    );
  }

  return (
    <Section eyebrow="My Piece" title={<>{result.piece.piece_name}</>}>
      <button onClick={reset} className="k-mono mb-6 text-muted-foreground hover:text-foreground">Enter a different code</button>
      <PieceRecord piece={result.piece} />
    </Section>
  );
}

function PieceRecord({ piece }: { piece: any }) {
  const fields: { group: string; rows: { label: string; key: string }[] }[] = [
    {
      group: "Identity",
      rows: [
        { label: "Piece", key: "piece_name" },
        { label: "Number", key: "piece_number" },
        { label: "Collection", key: "collection" },
        { label: "Edition", key: "edition_number" },
        { label: "Edition size", key: "edition_total" },
      ],
    },
    {
      group: "Make",
      rows: [
        { label: "Colourway", key: "colorway" },
        { label: "Size", key: "size" },
        { label: "Origin", key: "origin" },
        { label: "Workshop", key: "workshop" },
        { label: "Artisan", key: "artisan" },
      ],
    },
    {
      group: "Provenance & Care",
      rows: [
        { label: "Production date", key: "production_date" },
        { label: "Care instructions", key: "care_instructions" },
        { label: "Quality notes", key: "quality_notes" },
      ],
    },
  ];

  return (
    <div>
      {/* Piece header card */}
      <div className="bg-foreground/[0.07] bg-muted/10 p-6 mb-8 flex flex-col sm:flex-row gap-6 sm:items-start">
        <div className="flex-1">
          <p className="k-mono k-dim mb-1">{piece.collection}</p>
          <h3 className="k-lead mb-1">{piece.piece_name}</h3>
          <p className="text-sm text-muted-foreground">{piece.edition_number ?? ""}</p>
        </div>
        <div className="flex-shrink-0 text-right">
          <p className="font-mono text-xs text-muted-foreground tracking-[0.12em]">{piece.serial}</p>
          {piece.unlocked_at && (
            <p className="text-[10px] text-muted-foreground mt-1">
              Registered{" "}
              {new Date(piece.unlocked_at).toLocaleDateString("en-GB", {
                day: "2-digit", month: "short", year: "numeric",
              })}
            </p>
          )}
        </div>
      </div>

      {/* Details sections */}
      <div className="space-y-8">
        {fields.map((group) => {
          const visible = group.rows.filter((r) => piece[r.key] != null && piece[r.key] !== "");
          if (visible.length === 0) return null;
          return (
            <div key={group.group}>
              <p className="k-mono k-dim mb-3">{group.group}</p>
              <div className="bg-foreground/[0.07] space-y-2">
                {visible.map((row) => (
                  <div key={row.key} className="flex justify-between items-start px-5 py-3 gap-4">
                    <span className="k-mono k-dim flex-shrink-0">
                      {row.label}
                    </span>
                    <span className="text-sm text-right">{String(piece[row.key])}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Shared components
// ---------------------------------------------------------------------------

function Section({ eyebrow, title, sub, children }: { eyebrow: string; title: React.ReactNode; sub?: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="pb-4 mb-5 md:mb-8 ">
        <p className="k-mono k-dim mb-1.5 sm:mb-2">{eyebrow}</p>
        <h2 className="k-h3 text-xl">{title}</h2>
        {sub && <p className="text-xs sm:text-sm text-muted-foreground mt-2 break-words">{sub}</p>}
      </div>
      {children}
    </div>
  );
}

function Card({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="bg-background p-6">
      <p className="k-mono k-dim mb-2">{label}</p>
      <div className="k-lead"><em className="not-italic text-accent italic">{value}</em></div>
      <p className="text-xs text-muted-foreground mt-1">{sub}</p>
    </div>
  );
}

function Empty({ icon, title, cta }: { icon: string; title: string; cta: { to: string; label: string } }) {
  return (
    <div className="bg-foreground/[0.07] p-12 text-center">
      <div className="text-accent k-lead mb-3">{icon}</div>
      <p className="font-display text-xl mb-6">{title}</p>
      <Link to={cta.to} className="k-btn k-btn-ink">
        {cta.label}
      </Link>
    </div>
  );
}

function ThemePanel({ theme, flash }: { theme: ReturnType<typeof useTheme>; flash: (m: string) => void }) {
  return (
    <Section eyebrow="Appearance" title={<>Choose your colour</>} sub="Changes the colour, typeface and motion of the whole site. Saved to this browser.">
      <div className="max-w-[420px] mb-10"><ThemePanelBody /></div>

      <p className="k-mono k-dim mb-3">Typeface</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-10">
        {(["modern", "classic"] as Typeface[]).map((tf) => (
          <button key={tf} onClick={() => { theme.set({ typeface: tf }); flash(`Typeface: ${tf}`); }}
            className={cn(
              "border p-5 text-left transition-colors",
              theme.typeface === tf ? "border-accent" : "border-border hover:border-foreground/50",
            )}>
            <div className={cn("face-" + tf)}>
              <div className="k-lead mb-1">Aa KORE</div>
              <div className="font-body text-xs text-muted-foreground tracking-wide">
                {tf === "modern" ? "Newsreader and Inter" : "Inter throughout"}
              </div>
            </div>
            <p className="k-mono mt-3">
              {tf === "modern" ? "Serif" : "Sans"}
            </p>
          </button>
        ))}
      </div>

      <p className="k-mono k-dim mb-3">Settings</p>
      <div className="bg-foreground/[0.07] space-y-2">
        <ThemeRow label="Grain texture" on={theme.grain} onToggle={() => theme.set({ grain: !theme.grain })} />
        <ThemeRow label="Motion" on={theme.motion} onToggle={() => theme.set({ motion: !theme.motion })} />
      </div>
    </Section>
  );
}

function ThemeRow({ label, on, onToggle }: { label: string; on: boolean; onToggle: () => void }) {
  return (
    <div className="flex items-center justify-between p-4">
      <span className="text-sm">{label}</span>
      <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={onToggle} className={cn(
        "w-11 h-6 rounded-full relative transition-colors",
        on ? "bg-accent" : "bg-muted bg-foreground/[0.07]",
      )}>
        <span className={cn(
          "absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-background transition-transform",
          on && "translate-x-5",
        )} />
      </button>
    </div>
  );
}

function AccountPanel({ profile, email, avatarUrl, onSave, onSignOut, onAvatarUpload }: {
  profile: Profile | null;
  email?: string;
  avatarUrl?: string;
  onSave: (p: Partial<Profile>) => void;
  onSignOut: () => void;
  onAvatarUpload: (file: File) => void;
}) {
  const [fullName, setFullName] = useState(profile?.full_name ?? "");
  const [uploading, setUploading] = useState(false);
  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name ?? "");
    }
  }, [profile]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try { await onAvatarUpload(file); } finally { setUploading(false); }
    e.target.value = "";
  };

  const name = profile?.full_name?.split(" ")[0] || email?.split("@")[0] || "K";
  const initial = (name[0] || "K").toUpperCase();

  return (
    <Section eyebrow="Your Account" title={<>My Account</>} sub={email}>
      <div className="space-y-5 max-w-lg">
        <div className="flex items-center gap-4">
          <label className="relative cursor-pointer group">
            <div className="h-16 w-16 rounded-full bg-accent text-accent-foreground grid place-items-center font-display text-xl overflow-hidden">
              {avatarUrl
                ? <img src={avatarUrl} alt={name} className="h-full w-full object-cover" />
                : initial}
            </div>
            <div className="absolute inset-0 rounded-full bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-[9px] tracking-widest uppercase">
              {uploading ? "…" : "Upload"}
            </div>
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={handleFileChange} disabled={uploading} />
          </label>
          <div>
            <p className="k-mono k-dim">Profile photo</p>
            <p className="text-xs text-muted-foreground mt-0.5">Click to upload</p>
          </div>
        </div>
        <Field label="Full name" value={fullName} onChange={setFullName} />
        <p className="text-xs text-muted-foreground">Your phone, date of birth, sex and city are filled in under My ID Card.</p>
        <div className="flex gap-3 pt-3">
          <button onClick={() => onSave({ full_name: fullName })}
            className="k-btn k-btn-ink">
            Save
          </button>
          <button onClick={onSignOut}
            className="k-btn k-btn-soft">
            Sign out
          </button>
        </div>
        <PasswordChange />
      </div>
    </Section>
  );
}

function PasswordChange() {
  const [password, setPassword] = useState("");
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNote(null);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    setNote(error ? { ok: false, text: error.message } : { ok: true, text: "Password changed." });
    if (!error) setPassword("");
  };

  return (
    <form onSubmit={onSubmit} className="space-y-3 pt-6">
      <label htmlFor="new-password" className="k-mono k-dim">New password</label>
      <input id="new-password" type="password" autoComplete="new-password" required minLength={6} value={password}
        onChange={(e) => setPassword(e.target.value)}
        className="w-full bg-foreground/[0.07] px-4 py-3 text-sm focus:border-accent outline-none" />
      <button type="submit" disabled={busy} className="k-btn k-btn-ink disabled:opacity-50">
        {busy ? "..." : "Change password"}
      </button>
      {note && <p role="status" className={cn("text-sm", !note.ok && "text-destructive")}>{note.text}</p>}
    </form>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="space-y-2">
      <label className="k-mono k-dim">{label}</label>
      <input value={value} onChange={(e) => onChange(e.target.value)}
        className="w-full bg-muted/30 bg-foreground/[0.07] px-4 py-3 text-sm focus:border-accent outline-none" />
    </div>
  );
}
