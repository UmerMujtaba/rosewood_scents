# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm install
npm run dev        # dev server on :3000
npm run build      # production build
npm run start      # serve production build on :3000
npm run typecheck  # tsc --noEmit — the ONLY type gate (see below)
```

There is no lint script and no test suite in this repo.

**`next.config.ts` sets `typescript: { ignoreBuildErrors: true }`.** `npm run build` will happily ship type errors, so run `npm run typecheck` explicitly after any change.

## Setup

Copy `.env.example` → `.env.local`. Only the two `NEXT_PUBLIC_SUPABASE_*` vars are needed for the app to boot; Stripe is optional. Then run `supabase/schema.sql` followed by `supabase/seed.sql` in the Supabase SQL Editor. To grant admin: `UPDATE profiles SET role = 'admin' WHERE id = '<user-uuid>';`

## Architecture

Next.js 15 App Router + React 19, Supabase (auth + Postgres + Storage), Tailwind, optional Stripe. Path alias `@/*` → repo root.

### Three ways data is read — know which you're in

1. **Server Components** (`app/page.tsx`, `app/shop/page.tsx`) — `createClient()` from `lib/supabase/server.ts`, anon key, RLS applies. These use `export const revalidate = 60` and wrap queries in `try/catch` returning empty arrays, so pages render even with Supabase unconfigured.
2. **Client Components** (`app/shop/[slug]`, `app/account`, `app/admin`) — `createClient()` from `lib/supabase/client.ts`, queries run in `useEffect`, RLS applies as the logged-in user.
3. **Route handlers** (`app/api/**`) — `createServiceClient()` from `lib/supabase/server.ts`, **service-role key, RLS bypassed**. Any authorization must be enforced in the handler itself.

Both `lib/supabase/*.ts` fall back to `https://placeholder.supabase.co` when env vars are missing rather than throwing — this is deliberate so the app boots unconfigured. Requests then fail silently and pages show empty state.

### Auth and route protection

`middleware.ts` refreshes the Supabase session cookie and redirects unauthenticated users away from `/account` and `/admin`. It **no-ops entirely when Supabase env vars are absent**. It only checks *authentication*, never *role* — the admin-role check lives client-side in `app/admin/page.tsx` (`profiles.role !== 'admin'` → redirect). The admin API route at `app/api/admin/products/route.ts` has **no auth check at all** and runs with the service key; add one before exposing this publicly.

OAuth/magic-link returns land on `app/api/auth/callback/route.ts`, which exchanges the code for a session.

### Product CRUD path

Admin UI → `hooks/useProducts.ts` (React Query, key `["products"]`, mutations invalidate it) → `lib/api/products.ts` (fetch wrappers) → `app/api/admin/products/route.ts` (service client). The route handler exposes GET/POST/PUT/DELETE on one URL; PUT and DELETE take the id in the JSON **body**, not the path.

That route contains deliberate **`image_urls` fallback logic**: every query tries the `image_urls` column first, and on a "column does not exist" error retries without it (GET synthesizes `image_urls` from `image_url`). This exists because deployed Supabase instances may predate that column. Preserve this pattern when editing the route.

Images upload via `app/api/upload-images/route.ts`, which lazily creates the public `perfume-images` bucket (override with `SUPABASE_IMAGE_BUCKET`) and returns public URLs.

### Cart and checkout

The cart is **client-only** — `components/cart-context.tsx` persists to `localStorage` under `rosewood_cart`. The `cart_items` table exists in the schema but is not used by the app.

`app/api/checkout/route.ts` creates an order directly without payment processing — `orders` + `order_items` rows, compute total server-side, send two emails (one to owner, one to customer), and return `{ orderId, token }` for direct confirmation at `/order-confirmation?token=...`. The owner is notified immediately and can fulfill manually (bank transfer / COD / WhatsApp confirmation); the customer receives a confirmation email at checkout and another when the admin confirms the order (transitions to `processing`). Order status is set by the admin dashboard, never by an external payment system.

### Database

Schema in `supabase/schema.sql`; hand-maintained TypeScript mirror in `lib/types.ts` (`Database` interface plus `Perfume`, `Order`, `PerfumeWithDetails`, etc.). **Changing the schema means editing both files** — types are not generated.

RLS is on for every table. Public read on `perfumes`/`categories`/`scent_notes` and the join tables; user-scoped policies on `cart_items`, `user_favorites`, `orders`, `order_items`; `profiles` rows are auto-created by an `on_auth_user_created` trigger. Products relate to categories and scent notes through `perfume_categories` / `perfume_notes` join tables, queried via nested selects like `select("*, perfume_categories(categories(*)), perfume_notes(scent_notes(*))")` and then flattened in JS.

Several client queries cast through `as any` / `sb` aliases to sidestep Supabase's generated-type inference — that's the existing convention, not an accident.

### Styling

Tailwind with a custom `rosewood` color scale plus `cream` and `bark` (`tailwind.config.ts`). Fonts are loaded in `app/layout.tsx` as CSS variables and mapped to `font-sans` (Inter) and `font-serif` (Playfair Display). `cn()` in `lib/utils.ts` merges classes; `formatPrice`, `formatDate`, and `statusColors` also live there.

Remote images are restricted by `next.config.ts` to `images.unsplash.com` and `**.supabase.co` / `**.supabase.in` — new image hosts need to be added there.

Radix primitives are in `package.json` but there is no `components/ui` directory; components are written directly with Tailwind.
