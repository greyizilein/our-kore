export type Plate = { img: string; alt: string; note?: string };

/** A row of photographs in the house grid. Files live in /public/photos; sources are in docs/MEDIA.md. */
export function Plates({ items }: { items: Plate[] }) {
  return (
    <div className="k-cards k-plates" data-n={items.length}>
      {items.map((p) => (
        <figure key={p.img}>
          <div className="k-shot w-full aspect-[4/5]"><img src={`/photos/${p.img}.webp`} alt={p.alt} loading="lazy" style={{ objectPosition: "50% 50%" }} /></div>
          {p.note && <figcaption className="k-small k-muted">{p.note}</figcaption>}
        </figure>
      ))}
    </div>
  );
}
