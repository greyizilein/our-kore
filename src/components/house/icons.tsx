import type { ReactNode } from "react";

// KORE's own line icons, drawn on a 16 unit grid.

type P = { size?: number };
const make = (children: ReactNode) =>
  function Icon({ size = 16 }: P) {
    return (
      <svg viewBox="0 0 16 16" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={size > 20 ? 0.8 : 1} aria-hidden>
        {children}
      </svg>
    );
  };

export const Weave = make(<path d="M2 5h2.5M6.5 5h5M13.5 5h.5M2 8h.5M4.5 8h5M11.5 8H14M2 11h2.5M6.5 11h5M13.5 11h.5M5.5 2v1M5.5 7v2M5.5 13v1M10.5 4v2M10.5 10v2M8 2v4M8 10v4" />);
export const Clip = make(<><circle cx="8" cy="8" r="6" /><circle cx="8" cy="8" r="3.5" /><circle cx="8" cy="8" r=".6" fill="currentColor" /></>);
export const Tape = make(<path d="M2 5.5h12v5H2zM4.5 5.5V8M7 5.5v3M9.5 5.5V8M12 5.5v3" />);
export const Thread = make(<path d="M4.5 2h7M4.5 14h7M5.5 2v12M10.5 2v12M5.5 5l5 1.5M5.5 7.5l5 1.5M5.5 10l5 1.5" />);
export const Needle = make(<path d="M13.5 2.5 3 13M13.5 2.5c-1.5 0-2.5 1-2.5 2.5M11 5C8 3 5 4 4.5 6.5S7 10 9 9.5s4 .5 4 2.5" />);
export const Plus = make(<path d="M8 2.5v11M2.5 8h11" />);
export const Mark = make(<><circle cx="8" cy="8" r="6" /><path d="M8 4.5v4M8 10.8v.4" /></>);
export const Search = make(<path d="M8 13V3M4 7l4-4 4 4" />);
export const Close = make(<path d="m3 3 10 10M13 3 3 13" />);
export const Dice = make(<><path d="M2.5 2.5h11v11h-11z" /><path strokeWidth="1.4" strokeLinecap="round" d="M5.5 5.5h.01M10.5 5.5h.01M8 8h.01M5.5 10.5h.01M10.5 10.5h.01" /></>);
export const Out = make(<path d="M7 3H2.5v10.5H13V9M9 2.5h4.5V7M13.5 2.5 7 9" />);
export const LinkIcon = make(<path d="M6.5 9.5a2.5 2.5 0 0 0 3.6 0l2.6-2.6a2.55 2.55 0 0 0-3.6-3.6L8 4.4M9.5 6.5a2.5 2.5 0 0 0-3.6 0L3.3 9.1a2.55 2.55 0 0 0 3.6 3.6L8 11.6" />);
export const Copy = make(<path d="M5.5 5.5h8v8h-8zM10.5 5.5v-3h-8v8h3" />);
export const All = make(<path d="M2.5 2.5h4.5V7H2.5zM9 2.5h4.5V7H9zM2.5 9h4.5v4.5H2.5zM9 9h4.5v4.5H9z" />);
export const Book = make(<path d="M8 4C6.5 3 4.5 2.5 2 2.5v10c2.5 0 4.5.5 6 1.5 1.5-1 3.5-1.5 6-1.5v-10C11.5 2.5 9.5 3 8 4zM8 4v10" />);
export const House = make(<path d="M2 7.5 8 2.5l6 5M3.5 6.5v7h9v-7M6.5 13.5V9.5h3v4" />);
export const Rack = make(<path d="M8 5.5V4.5c1 0 1.5-.6 1.5-1.3S8.8 2 8 2s-1.5.500-1.5 1.2M8 5.5 14 10.5H2zM3.5 10.5v3h9v-3" />);
export const Swatches = make(<path d="M2.5 2.5h4v11h-4zM6.5 5.5 9.5 3l3 3-6 6M8 13.5h5.5v-4h-2" />);
export const Grid4 = make(<path d="M2.5 2.5h11v11h-11zM2.5 6.2h11M2.5 9.8h11M6.2 2.5v11M9.8 2.5v11" />);
export const Steps = make(<path d="M2 13.5h3.5V10H9V6.5h3.5V3H14" />);
export const Bars = make(<path d="M2.5 13.5V9M6.2 13.5V6.5M9.8 13.5V8M13.5 13.5v-11" />);
