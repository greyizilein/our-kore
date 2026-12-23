export type Faq = { q: string; a: string; link: { label: string; to: string; params?: Record<string, string> } };

/** Answers use only what KORE already says publicly on its own pages. */
export const FAQ: Faq[] = [
  { q: "What is KORE?", a: "KORE is a clothing house for intelligent casualwear. We release small collections where every piece is designed to work with the next one.", link: { label: "Read the manifesto", to: "/manifesto" } },
  { q: "What is in FORMME I?", a: "An outer shirt cut like a light jacket, an inner layer, and a relaxed trouser that finishes at the ankle. It is released as one full set.", link: { label: "See the release", to: "/product/$slug", params: { slug: "formme-i-full-set" } } },
  { q: "Is KORE made to order?", a: "Yes. Every cut is made to order. Save your measurements in My space and the atelier works from them.", link: { label: "Add your measurements", to: "/dashboard" } },
  { q: "Which sizes and colours are there?", a: "FORMME I comes in seven sizes, from XS to 3XL, and six colour combinations.", link: { label: "Check live inventory", to: "/inventory" } },
  { q: "What is it made from?", a: "A breathable cotton and lyocell twill, chosen for a cool hand, a fluid structure and everyday wear.", link: { label: "See the system", to: "/system" } },
  { q: "What happens if I damage a piece?", a: "Send it home. KORE mends for life: we repair or re-create a damaged piece rather than sell you a replacement.", link: { label: "Our five principles", to: "/manifesto" } },
  { q: "Will you restock a collection?", a: "No. Once a variant reaches its limit we stop making it.", link: { label: "See every collection", to: "/collection" } },
  { q: "How do I check that a KORE piece is real?", a: "Each registered piece carries a code. Scan it, or choose Passport in the search box at the top of this page and type it in.", link: { label: "Open my pieces", to: "/dashboard" } },
  { q: "Can I pass a piece on?", a: "Yes. The owner's record can be handed down with the piece, and the piece can be refitted for the person who wears it next.", link: { label: "About the atelier", to: "/atelier" } },
  { q: "Do you ship outside Nigeria?", a: "Yes, KORE ships worldwide. Message us with your city and we will tell you how it travels.", link: { label: "Talk to us", to: "/contact" } },
];
