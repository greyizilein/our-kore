import { useReleased } from "@/lib/released";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { SiteShell } from "@/components/chrome/site-shell";
import { supabase } from "@/integrations/kore-supabase/client";
import { cn } from "@/lib/utils";
import { FadeUp } from "@/lib/animation";

export const Route = createFileRoute("/inventory")({
  component: InventoryPage,
  head: () => ({ meta: [{ title: "Inventory | KORE" }] }),
});

interface InventoryItem {
  id: string;
  collection_slug: string;
  collection_name: string;
  piece_slug: string;
  piece_name: string;
  piece_number: string;
  total_units: number;
  sold_units: number;
  booked_units: number;
  available_units: number;
  status: string;
  sort_order: number;
  updated_at: string;
}

function toRoman(num: number): string {
  if (num <= 0) return "—";
  const vals = [1000, 900, 500, 400, 100, 90, 50, 40, 10, 9, 5, 4, 1];
  const syms = ["M", "CM", "D", "CD", "C", "XC", "L", "XL", "X", "IX", "V", "IV", "I"];
  let result = "";
  for (let i = 0; i < vals.length; i++) {
    while (num >= vals[i]) { result += syms[i]; num -= vals[i]; }
  }
  return result;
}

function InventoryPage() {
  const released = useReleased();
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [live, setLive] = useState(false);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  // Only pieces on show are listed.
  const shown = items.filter((i) => released?.some((p) => p.slug === i.piece_slug));

  const load = async () => {
    const { data } = await supabase
      .from("inventory")
      .select("*")
      .order("sort_order", { ascending: true });
    if (data) {
      setItems(
        data.map((row: any) => ({
          ...row,
          available_units: Math.max(
            0,
            (row.total_units ?? 0) - (row.sold_units ?? 0) - (row.booked_units ?? 0),
          ),
        })),
      );
    }
    setLoading(false);
  };

  useEffect(() => {
    load();

    const ch = supabase
      .channel("inventory-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "inventory" }, () => {
        load();
      })
      .subscribe((status) => {
        setLive(status === "SUBSCRIBED");
      });

    channelRef.current = ch;
    return () => { ch.unsubscribe(); };
  }, []);

  const activeCollection = shown.length > 0 ? shown[0].collection_name : null;
  const totalAvailable = shown.reduce((s, it) => s + it.available_units, 0);
  const totalUnits = shown.reduce((s, it) => s + it.total_units, 0);

  return (
    <SiteShell>
      <div className="k-wrap k-top pb-24">
        {/* Header */}
        <div className="mb-14">
          <div className="flex items-start justify-between gap-6 flex-wrap">
            <div>
              <p className="k-mono k-dim mb-3">
                Live Inventory
              </p>
              <h1 className="k-h3">
                {activeCollection ?? "Inventory"}
              </h1>
              {shown.length > 0 && (
                <p className="mt-3 text-sm text-muted-foreground">
                  {toRoman(totalAvailable)} of {toRoman(totalUnits)} pieces remaining
                </p>
              )}
            </div>

            {shown.length > 0 && <div className="k-mono flex items-center gap-2 mt-1">
              <span
                className={cn(
                  "w-1.5 h-1.5 rounded-full",
                  live ? "bg-emerald-400 animate-pulse" : "bg-muted-foreground",
                )}
              />
              <span className={live ? "text-emerald-400" : "text-muted-foreground"}>
                {live ? "Live" : "Connecting…"}
              </span>
            </div>}
          </div>
        </div>

        {/* Inventory grid */}
        {loading ? (
          <div className="k-mono k-dim">
            Loading inventory…
          </div>
        ) : shown.length === 0 ? (
          <div className="bg-foreground/[0.06] p-16 text-center">
            <p className="k-lead mb-3">No active collection</p>
            <p className="text-sm text-muted-foreground">
              Inventory will appear here when a collection is live.
            </p>
          </div>
        ) : (
          <div className="space-y-px bg-border">
            {shown.map((item, idx) => {
              const pct =
                item.total_units > 0
                  ? Math.round((item.available_units / item.total_units) * 100)
                  : 0;
              const isSoldOut = item.available_units === 0 || item.status === "sold_out";

              return (
                <motion.div
                  key={item.id}
                  className={cn(
                    "bg-background grid grid-cols-[1fr_auto] gap-6 items-center px-7 py-7 md:py-8",
                    isSoldOut && "opacity-60",
                  )}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: isSoldOut ? 0.6 : 1, y: 0 }}
                  transition={{ delay: idx * 0.06, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-3 mb-1">
                      <span className="font-mono text-[10px] tracking-[0.2em] text-muted-foreground">
                        N° {item.piece_number}
                      </span>
                      {isSoldOut && (
                        <span className="k-mono border border-muted-foreground/40 px-1.5 py-0.5 k-dim">
                          Sold out
                        </span>
                      )}
                      {item.status === "coming_soon" && (
                        <span className="k-mono border border-accent/40 px-1.5 py-0.5 k-dim">
                          Soon
                        </span>
                      )}
                    </div>
                    <p className="k-lead text-xl">{item.piece_name}</p>

                    {/* Availability bar — animates width from 0 on mount */}
                    <div className="mt-4 flex items-center gap-3">
                      <div className="flex-1 max-w-[200px] h-0.5 bg-border overflow-hidden">
                        <motion.div
                          className={cn(
                            "h-full",
                            pct > 50 ? "bg-accent" : pct > 20 ? "bg-amber-500" : "bg-destructive",
                          )}
                          initial={{ width: 0 }}
                          animate={{ width: `${pct}%` }}
                          transition={{ delay: idx * 0.06 + 0.3, duration: 0.9, ease: "easeOut" }}
                        />
                      </div>
                      <span className="k-mono k-dim">
                        {item.sold_units + item.booked_units} claimed
                      </span>
                    </div>
                  </div>

                  {/* Roman numeral count */}
                  <motion.div
                    className="text-right flex-shrink-0"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: idx * 0.06 + 0.2, duration: 0.4 }}
                  >
                    <div
                      className={cn(
                        "font-display",
                        item.available_units > 9
                          ? "text-3xl md:text-4xl"
                          : "text-4xl md:text-5xl",
                        isSoldOut
                          ? "text-muted-foreground/40"
                          : item.available_units <= 3
                            ? "text-destructive"
                            : "text-accent",
                      )}
                    >
                      {isSoldOut ? "—" : toRoman(item.available_units)}
                    </div>
                    <p className="k-mono k-dim mt-1.5">
                      {isSoldOut ? "None left" : "Available"}
                    </p>
                  </motion.div>
                </motion.div>
              );
            })}
          </div>
        )}

        {/* Footer note */}
        {shown.length > 0 && (
          <div className="k-mono mt-12 pt-6 flex flex-col sm:flex-row justify-between gap-4 k-dim">
            <span>Counts update in real time · booked + sold considered unavailable</span>
            <span>
              Last updated:{" "}
              {items[0]?.updated_at
                ? new Date(items[0].updated_at).toLocaleString("en-GB", {
                    day: "2-digit",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "—"}
            </span>
          </div>
        )}
      </div>
    </SiteShell>
  );
}
