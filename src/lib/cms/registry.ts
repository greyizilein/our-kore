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
      { id: "line",         label: "Large footer line", default: "Limited by design. Permanent by intent.", wired: true },
      { id: "tagline",      label: "Brand tagline", multiline: true, wired: true,
        default: "Intelligent casualwear. Architectural tailoring that balances structure with function, precision with comfort. Limited by design. Permanent by intent." },
      { id: "copy.legal",   label: "Copyright line",  default: `© ${new Date().getFullYear()} KORE. WARDROBE DESIGN SYSTEMS`, wired: true },
    ],
  },
  {
    id: "theme",
    label: "Theme",
    group: "Chrome",
    blocks: [
      { id: "color", label: "Site colour: kore, signal, maroon, ink, forest, clay, sky, plum, or a hex such as #1230B4", default: "maroon", wired: true },
      { id: "mode", label: "Light or dark", default: "light", wired: true },
    ],
  },
  {
    id: "home",
    label: "Home",
    group: "Marketing",
    blocks: [
      { id: "bar.text", label: "Announcement, text", wired: true, default: "Shipping worldwide" },
      { id: "bar.cta", label: "Announcement, link", wired: true, default: "Enter the collection" },
      { id: "hero.eyebrow", label: "Hero eyebrow", wired: true, default: "SS / 26" },
      { id: "hero.title", label: "Hero title", wired: true, default: "Intelligent casualwear." },
      { id: "hero.subhead", label: "Hero subhead", multiline: true, wired: true, default: "Intelligent wardrobe systems: engineered for the people who already know what they want, and for the ones learning to." },
      { id: "hero.cta.primary", label: "Primary CTA", wired: true, default: "Enter the collection" },
      { id: "hero.cta.secondary", label: "Secondary CTA", wired: true, default: "Speak to KORE" },
      { id: "releases.title", label: "Release gallery, title", wired: true, default: "New Release" },
      { id: "releases.body", label: "Release gallery, text", wired: true, default: "You get it when the house gives it to you." },
      { id: "doors.title", label: "Wall of names, title", wired: true, default: "The House — Collections" },
      { id: "wardrobe.title", label: "Construction, title", wired: true, default: "Architectural Construction" },
      { id: "wardrobe.body", label: "Construction, text", multiline: true, wired: true, default: "Every piece in the collection is resolved against the others: cut, weight, hem. Wear any combination." },
      { id: "features.title", label: "Pillars, title", wired: true, default: "Intelligent wardrobe systems" },
      { id: "architecture.title", label: "Intelligence map, title", wired: true, default: "The intelligence behind every piece" },
      { id: "architecture.body", label: "Intelligence map, text", multiline: true, wired: true, default: "Everyone already sews. KORE offers ownership that can be proved: one number, one record, for the life of the piece." },
      { id: "proof.title", label: "Charts, title", wired: true, default: "Rarity you can check" },
      { id: "proof.sub", label: "Charts, line below", wired: true, default: "Uniqueness should be uncommon." },
      { id: "promises.title", label: "Principles, title", wired: true, default: "Five principles. One garment at a time." },
      { id: "kept.title", label: "Growth chart, title", wired: true, default: "Permanent by intent." },
      { id: "stories.title", label: "Films, title", wired: true, default: "The KORE films" },
      { id: "membership.eyebrow", label: "Membership block — eyebrow", wired: true, default: "Membership" },
      { id: "membership.title", label: "Membership block — title", multiline: true, wired: true, default: "For the wardrobe you'll keep ten years." },
      { id: "membership.body", label: "Membership block — body", multiline: true, wired: true, default: "Members access new collections, discounted repairs, recraftings upon damage, and access to special editions ever open to a global 25-member circle. All in fit sizes, personal preferences and the KORE-class taste." },
      { id: "membership.cta", label: "Membership block — CTA", wired: true, default: "Become a member" },
    ],
  },
  {
    id: "manifesto",
    label: "Manifesto",
    group: "Editorial",
    blocks: [
      { id: "hero.eyebrow", label: "Hero eyebrow",        default: "The KORE Manifesto", wired: true },
      { id: "intro",        label: "Intro paragraph",     multiline: true, wired: true,
        default: "We started KORE because we couldn't find the right thing to wear. Most wardrobes are full but we all have our favourites and we like to wear them out until they're literally worn out—especially for guys who just reach and wear. So we decided to start making clothes for those people: the ones who play favourites and the ones who do but don't yet know why." },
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
