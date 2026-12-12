import type { ReactNode } from "react";
import { LazyVideo } from "@/components/chrome/lazy-video";

type Props = {
  eyebrow?: string;
  title: ReactNode;
  subtitle?: ReactNode;
  /** Either a video src (.mp4) or image URL */
  media: string;
  /** treat media as image even if it ends with mp4 */
  asImage?: boolean;
  align?: "left" | "center";
  height?: string;
};

export function PageHero({
  eyebrow,
  title,
  subtitle,
  media,
  asImage,
  align = "center",
  height = "min-h-[78svh] md:min-h-[78vh]",
}: Props) {
  const isVideo = !asImage && /\.(mp4|webm|mov)$/i.test(media);
  return (
    <section className={`relative ${height} overflow-hidden flex items-end bg-void text-paper`}>
      {isVideo ? (
        <LazyVideo src={media} className="absolute inset-0 h-full w-full" preload="auto" />
      ) : (
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url('${media}')` }}
        />
      )}
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(0_0_0/0.35)_0%,transparent_30%,rgb(0_0_0/0.65)_70%,rgb(0_0_0/0.7)_88%,var(--background)_100%)]" />
      <div
        className={`relative z-10 mx-auto w-full max-w-[1400px] px-6 lg:px-10 pb-16 lg:pb-24 pt-32 ${
          align === "center" ? "text-center" : ""
        }`}
      >
        {eyebrow && (
          <p className="eyebrow text-paper/70 mb-5">{eyebrow}</p>
        )}
        <h1 className="font-display font-light leading-[0.92] tracking-[-0.035em] text-[clamp(3rem,9vw,7.5rem)]">
          {title}
        </h1>
        {subtitle && (
          <p
            className={`mt-6 text-base md:text-lg text-paper/80 leading-relaxed max-w-xl ${
              align === "center" ? "mx-auto" : ""
            }`}
          >
            {subtitle}
          </p>
        )}
      </div>
    </section>
  );
}
