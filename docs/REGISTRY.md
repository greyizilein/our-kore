# KORE piece registry

Every KORE piece is a numbered record for life. This is how it works and how to switch it on.

## Switch it on (owner steps)

1. Run `migrations/2026-12-18-piece-registry.sql` in the Supabase SQL editor (after the core schema). It is safe to re-run.
2. In Vercel, make sure `KORE_SUPABASE_SERVICE_ROLE_KEY` is set (server only), and add `VITE_PUBLIC_SITE_URL` with the live domain so printed QR codes never point at a preview URL.
3. Sign in as admin, open **Registry desk** (`/registry-desk`, linked from the admin console) and open an edition per colourway, e.g. FORMME I · KORE Blue · 150. This mints pieces 001–150, each with a QR token, a barcode serial and a private owner code. The total is locked forever.
4. Print labels from the desk (select pieces → Print labels): QR + Code 128 barcode + serial, and the private code for the owner card.

## What happens on its own

- **Payment** (Paystack verify or webhook): the order gets the buyer's email and `kore_assign_pieces_for_order` reserves the lowest free number in the matching edition (product slug + colourway). Idempotent. If no edition exists or it is sold out, the order is marked `registry_status = no_edition / partial` for the team.
- **Sync**: when the owner opens My space → My pieces, every piece bought with (or transferred to) their email is attached to their account. Guest checkouts included.
- **Scan**: the QR opens `/p/<token>`, the public passport. Strangers see number, edition, circulation, life events and owners by initials. The owner also sees size, care and the private code. Each scan is logged.

## Permanence, enforced by the database

- An edition's total can never be raised; an edition with pieces cannot be deleted.
- No piece can be inserted past its edition's total.
- A piece keeps its number for life; a sold piece cannot be deleted (retire it: `out_of_circulation`).
- Rebuilds raise `build_count`; they never create a piece.
- Transfers: owner requests from My pieces → admin approves on the desk → ownership history closes, the piece moves to the new email/account with a new private code.

## Statuses

available → assigned → in_atelier → made → verified → dispatched → owned, plus rebuilding, transfer_pending, out_of_circulation.
