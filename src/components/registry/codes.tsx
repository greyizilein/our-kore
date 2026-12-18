import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";

/** The canonical address a KORE code opens. Set VITE_PUBLIC_SITE_URL in production so printed labels never point at a preview domain. */
export function siteOrigin() {
  const env = (import.meta as any).env?.VITE_PUBLIC_SITE_URL as string | undefined;
  if (env) return env.replace(/\/$/, "");
  if (typeof window !== "undefined") return window.location.origin;
  return "https://kore.example";
}

export function passportUrl(token: string) {
  return `${siteOrigin()}/p/${token}`;
}

/** QR code (SVG) that opens the piece's passport. */
export function PieceQR({ token, href, label, dark = "#000000", light = "#ffffff" }: { token: string; href?: string; label?: string; dark?: string; light?: string }) {
  const [svg, setSvg] = useState<string>("");
  useEffect(() => {
    let live = true;
    QRCode.toString(href ?? passportUrl(token), { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark, light } })
      .then((s) => live && setSvg(s))
      .catch(() => live && setSvg(""));
    return () => {
      live = false;
    };
  }, [token, href, dark, light]);
  return (
    <div
      role="img"
      aria-label={label ?? "QR code that opens this piece's passport"}
      dangerouslySetInnerHTML={{ __html: svg }}
      style={{ width: "100%", height: "100%" }}
    />
  );
}

/** Code 128 barcode of the piece's serial, for the atelier and the warehouse scanner. */
export function PieceBarcode({ serial, height = 56 }: { serial: string; height?: number }) {
  const ref = useRef<SVGSVGElement | null>(null);
  useEffect(() => {
    let live = true;
    import("jsbarcode").then(({ default: JsBarcode }) => {
      if (!live || !ref.current) return;
      try {
        JsBarcode(ref.current, serial, {
          format: "CODE128",
          displayValue: false,
          margin: 0,
          height,
          width: 1.6,
          background: "transparent",
          lineColor: "#000000",
        });
        ref.current.setAttribute("preserveAspectRatio", "none");
      } catch {
        /* an unprintable serial simply shows no bars */
      }
    });
    return () => {
      live = false;
    };
  }, [serial, height]);
  return <svg ref={ref} role="img" aria-label={`Barcode for ${serial}`} />;
}
