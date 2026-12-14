// WhatsApp is KORE's only contact channel. Plain wa.me links: no API, no cost.

export const KORE_WHATSAPP = "2348139293216";

export function whatsappUrl(message = "Hi KORE, I'd like to talk to the atelier."): string {
  return `https://wa.me/${KORE_WHATSAPP}?text=${encodeURIComponent(message)}`;
}
