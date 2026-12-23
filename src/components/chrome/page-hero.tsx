import type { ReactNode } from "react";
import { LazyVideo } from "@/components/chrome/lazy-video";
import { Room } from "@/components/house/room";

type Props = {
  eyebrow?: string;
  title: ReactNode;
  subtitle?: ReactNode;
  /** A video (.mp4) or image URL. Leave out for a text-only opening. */
  media?: string;
  /** CSS object-position for the media. */
  position?: string;
  children?: ReactNode;
};

/** The opening of every inner page: the brand field, a headline and one film. */
export function PageHero({ eyebrow, title, subtitle, media, position, children }: Props) {
  const isVideo = !!media && /\.(mp4|webm|mov)$/i.test(media);
  return (
    <section className="k-lede" data-tone="brand" data-first data-solo={media ? undefined : ""}>
      <Room />
      <div className="k-wrap">
        <div className="k-lede-text">
          {eyebrow && <p className="k-mono">{eyebrow}</p>}
          <h1 className="k-h1">{title}</h1>
          {subtitle && <p className="k-body">{subtitle}</p>}
          {children}
        </div>
        {media && (
          <div className="k-lede-media">
            {isVideo ? <LazyVideo src={media} preload="auto" position={position} /> : <img src={media} alt="" style={{ objectPosition: position }} />}
          </div>
        )}
      </div>
    </section>
  );
}
