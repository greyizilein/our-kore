import { useEffect, useRef, useState, type ReactNode } from "react";

/** Thin 16px arrow used on every button. */
export function Arrow({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" aria-hidden className={`k-arrow ${className}`}>
      <path d="M2 8h11.5M9 3.5 13.5 8 9 12.5" />
    </svg>
  );
}

/** KORE monogram and wordmark, set in the house serif. */
export function Logo() {
  return (
    <span className="k-logo">
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" aria-hidden>
        <circle cx="12" cy="12" r="11.25" />
        <circle cx="12" cy="12" r="9.25" strokeWidth=".5" />
        <path fill="currentColor" stroke="none" d="M7.4 6.9h4v.5l-1.2.2v4l4-3.9-1-.3v-.5h3.3v.5l-1.2.3-3.2 3 3.7 5.7 1.1.3v.5h-2.5l-3.5-5.6-.7.7v4l1.2.3v.5h-4v-.5l1.2-.3V7.6l-1.2-.2z" />
      </svg>
      <span>KORE</span>
    </span>
  );
}

/** True while the element is on screen. */
export function useOnScreen<T extends Element>(rootMargin = "0px") {
  const ref = useRef<T>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setOn(e.isIntersecting), { rootMargin });
    io.observe(el);
    return () => io.disconnect();
  }, [rootMargin]);
  return [ref, on] as const;
}

/** False when the visitor asked for less motion, in the system or in KORE's own settings. */
export function motionAllowed() {
  return (
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
    !document.documentElement.classList.contains("motion-reduced")
  );
}

/**
 * Steps through `count` items while on screen. `progress` (0 to 1) is written
 * to the --p custom property on the returned ref, so nothing re-renders per frame.
 * Choosing an item stops the rotation.
 */
export function useAutoStep<T extends HTMLElement>(count: number, ms: number) {
  const [ref, on] = useOnScreen<T>("-20% 0px");
  const [index, setIndex] = useState(0);
  const [held, setHeld] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (held || !motionAllowed()) { el.style.setProperty("--p", "1"); return; }
    if (!on) return;
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / ms);
      el.style.setProperty("--p", p.toFixed(3));
      if (p >= 1) setIndex((i) => (i + 1) % count);
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [index, on, held, count, ms, ref]);

  const choose = (i: number) => { setHeld(true); setIndex(i); };
  return { ref, index, choose };
}

export function CopyButton({ text, label, className = "k-icon", children }: { text: string; label: string; className?: string; children: ReactNode }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={className}
      aria-label={done ? "Copied" : label}
      title={done ? "Copied" : label}
      onClick={() => {
        navigator.clipboard?.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1600);
        }).catch(() => {});
      }}
    >
      {done ? (
        <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" aria-hidden><path d="m3 8.5 3.2 3.2L13 4.8" /></svg>
      ) : children}
    </button>
  );
}
