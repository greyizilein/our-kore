# KORE

## The ideal
Someone who has never heard of KORE lands on the site, understands within one screen that this is a serious house with a system behind its clothes, finds the piece or answer they want by typing it, and remembers the page. An owner uses the same site to look up a piece for as long as they keep it.

## Direction
Company site. The layout, type scale, spacing, components and motion follow the reference capture Xeros supplied on 2026-12-23. Copy, logo, images, films and data are KORE's. Do not add the reference company's name, text, logos, customer marks or fonts.

## Signature
- The front-page search box answers from KORE's own pieces, collections, journal and help, and opens piece passports.
- One colour drives the whole site and can be changed live.
- The intelligence map (`components/house/intelligence.tsx`): a turning globe of the eight things that happen to a piece, each marked built or being built, and four charts that draw the rules.

## Colour system (`src/lib/theme/theme-context.tsx`)
- One brand hex sets the field, gradients, announcement bar, footer, tints, charts and text on colour. Contrast is worked out from the hex.
- For everyone: Admin > Pages > Theme (a palette name or any hex, and light or dark). For one visitor: the picker in the header, search box, footer and My space.
- In code: `DEFAULT_THEME` or a new row in `PALETTES`.
- Never write a brand hex in a component. Use the tokens. Garment colours are the exception.

## Structure
- `src/components/house/`: front-page sections. `src/components/chrome/`: header, footer, page openings, colour picker.
- `src/styles/house.css`: every `k-*` class, with tablet and phone rules at the end. These sit outside Tailwind's layers, so they win over utilities.
- `public/house/walk-study.png` (165 frames, 96x108, 15 across). `public/people/`: face crops from the site's own films.
- Release gallery: `src/components/house/releases.tsx`. It lists products set to "live" in Admin > Products.
- Fonts are self-hosted: Newsreader, Inter, Geist Mono.

## Copy rules
- Only facts KORE already states in public. No invented customers, quotes or numbers. No prices on the front page.
- Plain sentences. No em dashes in new copy.

## Rules learned
- Always render the same first frame on server and client. `useReducedMotion` branches left content invisible for people who prefer less motion.
- Round computed inline percentages, or hydration reports a mismatch.
- Never open a full-screen menu under the announcement bar; the close button must stay reachable.

## Stock media
- `public/photos/` and the films listed in `docs/MEDIA.md` come from Pexels.
- No KORE product outside the front page's product gallery, where each piece appears when it is released (Xeros, 2026-12-23). Use people's faces elsewhere.
- No glimpses of KORE clothing, colours or designs, and no films that show off outfits (they read as glimpses). Pieces appear only when released.
- Never show stock clothes as KORE pieces, or stock people as KORE makers or owners.

## Known issues
- `/atelier` now redirects to `/system` (no tailors or partners on the site).
- The concierge AI and design records have no code yet; the map says "Being built". Change `built` in `intelligence.tsx` when they exist.
- The registry needs `migrations/2026-12-18-piece-registry.sql` run on the live database before passports work.
- The database is unreachable from the build machine, so journal entries, stock and signed-in pages were not checked with live data.
- `tsc` reports older errors from the Supabase types. The build does not depend on them.

## Next
1. Replace the stock films and photographs with KORE's own shoot. `docs/MEDIA.md` lists every one.
2. Real owner stories in the film carousel, with permission.

## 2026-12-23: Xeros's rules that override earlier notes
- Use Xeros's original wording (from the old site). Do not write new marketing copy.
- Nothing about the clothing before release: no piece or collection names, colours, designs, fabrics, parts or sizes.
- A released piece is on show for a short while only (`show_days`, default 7, set per piece in Admin > Products). The clock starts when it is saved as Live; to show it again, save as Draft then Live.
- Films fit the current design; "full" did not mean enlarging every film.

## 2026-12-23: the intelligence direction
- Sell proof: technology, AI and ownership. Show how, why and when. No tailors or partners.
- Default theme is maroon.
- Charts draw rules or arithmetic only, and label examples as examples. Never show invented figures as live data.

## 2026-12-23: registry, passports, concierge (47 items, approved by Xeros)

- The ID card is about the person only (Xeros): bank-card proportions, two colours, front and back, QR inside a fingerprint mark. No clothing on it, because cards are not reissued per purchase. Drawn once on canvas (components/registry/idcard.ts) for screen, saved picture and print.
- Xeros likes this two-colour passport design. Do not swap it for another card style.
- Owners pick their passport colour from the site's eight palettes; empty follows the site.
- Google AI is wired and off. Requests and invitations ships off. Intelligence map still says Concierge is being built, because no AI is on.
- Rules learned: money and identity facts come from the server, never the browser; test the database guards with statements that match rows, and remember TRUNCATE skips row triggers.
- Owner steps and limits: docs/REGISTRY.md.
- Next: run both migrations on the live database (needs Xeros's yes), connect email and WhatsApp sending, per-IP limit on starting checkout (someone could hold numbers without paying for 30 minutes), government ID checks are not included.
- Shipping prices in src/lib/shipping.ts (₦15, ₦45) look like old euro amounts. Xeros to confirm.

- ID card (Xeros, 2026-12-23): use their fingerprint icon with the QR inside; the card photo is the face only, never full body.
- ID card (Xeros, 2026-12-24): everything on the card must be functional (no "scan to access" line, no filler lines). Sign-in code sits almost invisible in a foil stamp near the KORE ID; the fingerprint carries the pieces and WhatsApp page.
- ID card (Xeros, 2026-12-24, later): no marks on the fingerprint, no stamp circle; sign-in code is a faint square level with the KORE ID.
- Fingerprint (Xeros, 2026-12-24): unlocks sign-in (passkey), tap = own details with nothing about clothing, hold = WhatsApp, only the QR reveals pieces, and the print is the KORE logo.

## 2026-12-24: no materials in public
Xeros: nothing about KORE materials, fabrics or make-up may appear anywhere public, including owner views. Admin keeps the fields for the house only.
