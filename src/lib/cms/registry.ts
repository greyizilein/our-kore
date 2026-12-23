// Registry of editable pages and their blocks.
// Adding a page here makes it appear in the admin Pages panel.
// To make a block actually editable on the live site, wire it via
// `usePageText(pageId, blockId, default)` or `<T page="..." id="..." default="..." />`
// in the corresponding component.

export type Block = {
  id: string;
  label: string;
  default: string;
  multiline?: boolean;
  /** When true, this block is wired to render through the CMS hook. */
  wired?: boolean;
};

export type PageDef = {
  id: string;
  label: string;
  group: "Chrome" | "Marketing" | "Editorial" | "Commerce" | "Account" | "Agent";
  blocks: Block[];
};

export const PAGES: PageDef[] = [
  {
    id: "footer",
    label: "Footer",
    group: "Chrome",
    blocks: [
      { id: "line",         label: "Large footer line", default: "Imagine a wardrobe with nothing spare", wired: true },
      { id: "copy.legal",   label: "Copyright line",  default: `© ${new Date().getFullYear()} KORE. WARDROBE DESIGN SYSTEMS`, wired: true },
    ],
  },
  {
    id: "theme",
    label: "Theme",
    group: "Chrome",
    blocks: [
      { id: "color", label: "Site colour: kore, signal, maroon, ink, forest, clay, sky, plum, or a hex such as #1230B4", default: "kore", wired: true },
      { id: "mode", label: "Light or dark", default: "light", wired: true },
    ],
  },
  {
    id: "home",
    label: "Home",
    group: "Marketing",
    blocks: [
      { id: "bar.text", label: "Announcement, text", wired: true, default: "The first KORE release is on its way:" },
      { id: "bar.cta", label: "Announcement, link", wired: true, default: "See the gallery" },
      { id: "top.title", label: "Opening, headline", wired: true, default: "The wardrobe that thinks with you" },
      { id: "top.sub", label: "Opening, line below", wired: true, default: "Intelligent casualwear, made to order and limited by design." },
      { id: "top.cta", label: "Opening, button", wired: true, default: "View the collection" },
      { id: "releases.title", label: "Release gallery, title", wired: true, default: "The release gallery" },
      { id: "releases.body", label: "Release gallery, text", wired: true, default: "Each piece appears here on the day it is released." },
      { id: "doors.title", label: "Wall of names, title", wired: true, default: "One house, twelve doors." },
      { id: "wardrobe.title", label: "Wardrobe, title", wired: true, default: "Made for people" },
      { id: "wardrobe.body", label: "Wardrobe, text", multiline: true, wired: true, default: "We start with the person, how they stand, sit and move, and cut for that." },
      { id: "features.title", label: "System, title", wired: true, default: "One system, made for one person" },
      { id: "motion.title", label: "Motion study, title", wired: true, default: "Drawn from how a body moves" },
      { id: "motion.body", label: "Motion study, text", multiline: true, wired: true, default: "We start with the person, not the garment. How they stand, turn and walk decides where the cloth sits, where it falls, and where it lets go." },
      { id: "promises.title", label: "Promises, title", wired: true, default: "Built to be kept and handed on" },
      { id: "plotted.title", label: "Charts, title", wired: true, default: "Small by choice, exact by habit" },
      { id: "kept.title", label: "Growth chart, title", wired: true, default: "A wardrobe you keep grows richer every year" },
      { id: "stories.title", label: "Films, title", wired: true, default: "Made for people who play favourites" },
      { id: "close.line1", label: "Closing, first line", wired: true, default: "Own fewer clothes." },
      { id: "close.line2", label: "Closing, second line (the last word types itself)", wired: true, default: "Wear them" },
    ],
  },
  {
    id: "manifesto",
    label: "Manifesto",
    group: "Editorial",
    blocks: [
      { id: "hero.eyebrow", label: "Hero eyebrow",        default: "The KORE Manifesto", wired: true },
      { id: "intro",        label: "Intro paragraph",     multiline: true, wired: true,
        default: "We started KORE because we couldn't find the right thing to wear. Most wardrobes are full but we all have our favourites and we like to wear them out until they're literally worn out, especially for guys who just reach and wear. So we decided to start making clothes for those people: the ones who play favourites and the ones who do but don't yet know why." },
      { id: "sign.title",   label: "Sign-the-book title", default: "Add your name to the principles. Hold the house to them.", wired: true },
    ],
  },
  {
    id: "atelier",
    label: "Atelier",
    group: "Editorial",
    blocks: [
      { id: "hero.eyebrow",  label: "Hero eyebrow",   default: "The Atelier", wired: true },
      { id: "hero.subtitle", label: "Hero subtitle",  multiline: true, wired: true,
        default: "Every KORE piece carries its maker. Four houses, three continents, paid above market." },
      { id: "intro",         label: "Intro paragraph", multiline: true, wired: true,
        default: "Every KORE product is designed to fit. One variant of each collection is made available at a thin limit. Only about 1 in 44 million people will ever own a KORE.\n\nThe product information is only accessible to the KORE owner and can be passed down across generations. Once a variant has reached limit production number, we cease creating that KORE. But all created versions can be recreated over and over again with the exact same specifications.\n\nSo, a parent can will their KORE to their child, and the product can continually be redesigned to fit, throughout that child's lifetime." },
      { id: "quote",         label: "Closing quote",   multiline: true, wired: true,
        default: "KORE is ushering in a new era of ownership. Once you own your KORE, no one else will ever own an identical KORE product." },
    ],
  },
  {
    id: "membership",
    label: "Membership",
    group: "Editorial",
    blocks: [
      { id: "hero.eyebrow",  label: "Hero eyebrow", default: "Membership", wired: true },
      { id: "hero.subtitle", label: "Hero subtitle", multiline: true, wired: true,
        default: "The Circle & KORE memberships. Only for those who want to own their privilege, and want to state how they want to be known." },
    ],
  },
  {
    id: "system",
    label: "System",
    group: "Marketing",
    blocks: [
      { id: "hero.eyebrow",  label: "Hero eyebrow",   default: "The System", wired: true },
      { id: "hero.title",    label: "Hero title",     multiline: true, wired: true,
        default: "One house.\nOne logic." },
      { id: "hero.subtitle", label: "Hero subtitle",  multiline: true, wired: true,
        default: "A modular wardrobe architecture. Each piece resolves into the next. Built for longevity and permanence." },
      { id: "intro",         label: "Intro paragraph", multiline: true, wired: true,
        default: "Every piece is resolved against the others, in cut, weight and hem." },
    ],
  },
  {
    id: "contact",
    label: "Contact",
    group: "Marketing",
    blocks: [
      { id: "eyebrow",      label: "Eyebrow",         default: "In conversation", wired: true },
      { id: "title",        label: "Title",            default: "Reach the atelier.", wired: true },
      { id: "response",     label: "Response promise", default: "We answer within a day.", wired: true },
      { id: "form.heading", label: "Form heading",     default: "Send a message", wired: true },
      { id: "form.cta",     label: "Form CTA",         default: "Send", wired: true },
    ],
  },
  {
    id: "journal",
    label: "Journal",
    group: "Editorial",
    blocks: [
      { id: "hero.eyebrow",  label: "Hero eyebrow",  default: "The Journal", wired: true },
      { id: "hero.title",    label: "Hero title",    default: "Notes from the atelier.", wired: true },
      { id: "hero.subtitle", label: "Hero subtitle", multiline: true, wired: true,
        default: "Essays, dispatches, and thinking from inside the house." },
    ],
  },
  {
    id: "collection",
    label: "Collection",
    group: "Commerce",
    blocks: [
      { id: "hero.eyebrow",  label: "Hero eyebrow",  default: "Collections", wired: true },
      { id: "hero.title",    label: "Hero title",    default: "A gallery of art, worn daily.", wired: true },
      { id: "hero.subtitle", label: "Hero subtitle", multiline: true, wired: true,
        default: "KORE offers four major collections with limited variants under each collection. Each variant is released to complement the other." },
    ],
  },
  {
    id: "inventory",
    label: "Inventory",
    group: "Commerce",
    blocks: [
      { id: "hero.eyebrow",  label: "Hero eyebrow",  default: "Live Inventory", wired: true },
      { id: "hero.title",    label: "Hero title",    default: "Every unit. Accounted for.", wired: true },
      { id: "hero.subtitle", label: "Hero subtitle", multiline: true, wired: true,
        default: "Real-time stock. No restocks. No surprises." },
    ],
  },
  {
    id: "cart",
    label: "Bag",
    group: "Commerce",
    blocks: [
      { id: "eyebrow",     label: "Page eyebrow",    default: "Your Bag", wired: true },
      { id: "empty.title", label: "Empty bag title", default: "Nothing here yet.", wired: true },
      { id: "empty.body",  label: "Empty bag body",  default: "The collection is waiting.", wired: true },
      { id: "empty.cta",   label: "Empty bag CTA",   default: "Browse the collection", wired: true },
    ],
  },
  {
    id: "checkout",
    label: "Checkout",
    group: "Commerce",
    blocks: [
      { id: "eyebrow",    label: "Eyebrow",    default: "Checkout", wired: true },
      { id: "title",      label: "Title",      default: "Quiet, considered checkout.", wired: true },
      { id: "terms.text", label: "Terms text", multiline: true, wired: true,
        default: "By placing this order you agree to the KORE manifesto and our return policy." },
      { id: "pay.cta",    label: "Pay CTA",    default: "Pay with Paystack", wired: true },
    ],
  },
  {
    id: "login",
    label: "Login",
    group: "Account",
    blocks: [
      { id: "eyebrow",     label: "Eyebrow",      default: "Members", wired: true },
      { id: "title",       label: "Title",        default: "Enter here.", wired: true },
      { id: "subtitle",    label: "Subtitle",     multiline: true, wired: true,
        default: "Your space. Your wardrobe. Your KORE." },
      { id: "signin.cta",  label: "Sign in CTA",  default: "Sign in", wired: true },
      { id: "signup.cta",  label: "Sign up CTA",  default: "Create account", wired: true },
    ],
  },
  {
    id: "dashboard",
    label: "My Space",
    group: "Account",
    blocks: [
      { id: "welcome",      label: "Welcome greeting",  default: "Welcome back.", wired: true },
      { id: "overview.sub", label: "Overview subtitle", default: "Your KORE, at a glance.", wired: true },
      { id: "tier.upgrade", label: "Upgrade prompt",    default: "Unlock more with The Circle.", wired: true },
    ],
  },
];

export function pageKeys(): string[] {
  return PAGES.map((p) => `page:${p.id}`);
}

export function findPage(id: string): PageDef | undefined {
  return PAGES.find((p) => p.id === id);
}
