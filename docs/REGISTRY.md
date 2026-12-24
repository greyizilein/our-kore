# KORE registry, passports and concierge

Every customer has one permanent KORE ID and one passport. Every garment is a numbered record for life.

## Switch it on (owner steps)

1. In the Supabase SQL editor run `migrations/2026-12-18-piece-registry.sql`, then `migrations/2026-12-23-passport.sql`, after the core schema. The second is safe to re-run. **Do not re-run the first one after the second**: it would bring back older rules.
2. In Vercel add, server side:
   - `KORE_SUPABASE_SERVICE_ROLE_KEY`
   - `KORE_PASSPORT_SECRET`: any random text of 32 characters or more. It signs records, live codes and cards. Keep a copy somewhere safe and never change it: changing it stops every printed card and signature.
   - `VITE_PUBLIC_SITE_URL`: the live address, so printed QR codes never point at a preview.
   - `PAYSTACK_SECRET_KEY` (already used by checkout).
3. Deploy, sign in as admin, open `/registry-desk`, and open one edition per colour. The total is locked forever.
4. On the desk's **Today** tab, check the Set-up list. Anything "Off" says what it needs.

### Optional, until then the site still works

| To turn on | Set |
| --- | --- |
| Email updates | `RESEND_API_KEY`, `KORE_MAIL_FROM` (a verified sender) |
| WhatsApp updates and phone codes | `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID`, `WHATSAPP_TEMPLATE` (approved template), `WHATSAPP_TEMPLATE_LANGUAGE` |
| Alerts to you by email | `KORE_ALERT_EMAIL` |
| Google AI in the concierge | `KORE_AI_ENABLED=true`, `GOOGLE_AI_API_KEY`, optionally `KORE_AI_MODEL` |
| Membership plans | `PAYSTACK_PLAN_ACCESS`, `_RESERVE`, `_ATELIER`, `_CIRCLE` |

Without a sending account every message waits on the desk's **Messages** tab, where you can send it by hand. Without WhatsApp, a customer confirms their phone by sending you a code, and you confirm it on the **Today** tab.

`KORE_ADMIN_MEMBER_CODE` is no longer used. Remove it.

## What a customer has

- **My ID card**: bank-card sized, front and back. Name, photo, date of birth, sex and city are filled in under "Your details" on that page; size under Fit Studio. The back names the owner. About the person only: photo (face only, cropped on the member's device by `face.ts`), name, username, KORE ID, age, sex, city, size, membership, date joined. Age, sex and city are typed in by the customer and not verified. Their colour, from the site's eight. Pieces are never listed on it.
- **Front**: a faint square sign-in code level with the KORE ID opens their space. The fingerprint (icon Xeros chose, also the site's logo mark) is printed plain. In the site: tap it for your own details (no sizes beyond the card, no pieces), hold it for WhatsApp. The code is the only thing on the card that leads to pieces. On a physical card the print needs an NFC chip (NTAG213 or similar) under it, written with "Copy chip link"; it opens `/c` (genuine card, name, face, WhatsApp; no pieces).
- **Fingerprint unlock**: Supabase passkeys (experimental). A device that turned it on shows the card (without its code) on the sign-in screen; touching the print asks the device's sensor or screen lock. Needs Authentication > Passkeys switched on in Supabase (relying party ID = the site's domain; changing domain later voids every passkey). Hidden while off. "Sign out everywhere" removes all passkeys. Test locally on `localhost`, not 127.0.0.1.
  The public link opens no account.
- **Each piece's record** (`/p/<token>`, opened by its QR): strangers see genuine, number and status, plus picture and username if the owner allows it. The owner also sees size, material, price and history.
- **Signing in by card**: scanning the QR opens their space. A new phone asks for their PIN once. A card sign-in can never move, delete or export anything without a fresh password or email link.
- **Live code**: changes every 30 seconds and proves the owner is holding it. Anyone checks it at `/verify`.

## What happens on its own

- Checkout takes prices from the catalogue, never the browser, and holds a number while the customer pays.
- A payment that does not match is kept for you to look at and gets no number.
- Guest purchases join an account once its email is confirmed.
- Unpacked pieces cannot be marked as sent until their tag is scanned against the order.
- A transfer needs the new owner to accept and KORE to approve. The old owner's access and codes stop at that moment.
- History and the desk log are locked chains. The database refuses edits, deletes and emptying.

## Limits, honestly

No system cannot be cracked. A printed label can be copied, which is why only a live code proves ownership. KORE does not check government ID, and does not hold money for a sale between owners.

## Statuses

available, assigned, in_atelier, made, verified, dispatched, owned, plus rebuilding, transfer_pending, out_of_circulation.
