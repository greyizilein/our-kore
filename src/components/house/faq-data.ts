export type Faq = { q: string; a: string; link: { label: string; to: string; params?: Record<string, string> } };

/** Each answer is KORE's own wording from elsewhere on the site. */
export const FAQ: Faq[] = [
  { q: "What is KORE?", a: "Intelligent wardrobe systems: engineered for the people who already know what they want, and for the ones learning to.", link: { label: "Read Manifesto", to: "/manifesto" } },
  { q: "When is the next release?", a: "Each collection is released periodically. Each piece is intentional.", link: { label: "The collections", to: "/collection" } },
  { q: "Is KORE made to order?", a: "Every cut is precise and made to order.", link: { label: "My space", to: "/dashboard" } },
  { q: "How do repairs work?", a: "Lifetime mending. We don't restock, we re-create. A KORE damaged product returns home.", link: { label: "Read Manifesto", to: "/manifesto" } },
  { q: "Will you restock?", a: "Once a variant has reached limit production number, we cease creating that KORE. But all created versions can be recreated over and over again with the exact same specifications.", link: { label: "The Atelier", to: "/atelier" } },
  { q: "Can I pass a piece on?", a: "A parent can will their KORE to their child, and the product can continually be redesigned to fit, throughout that child's lifetime.", link: { label: "The Atelier", to: "/atelier" } },
  { q: "Who makes KORE?", a: "Every KORE piece carries its maker. Four houses, three continents, paid above market.", link: { label: "The Atelier", to: "/atelier" } },
  { q: "What is The Circle?", a: "Globally capped at 25 members. A seat in The Circle is not bought — it is earned and held.", link: { label: "Membership", to: "/membership" } },
  { q: "How do I reach you?", a: "Reach the atelier. We answer within a day.", link: { label: "Speak to KORE", to: "/contact" } },
];
