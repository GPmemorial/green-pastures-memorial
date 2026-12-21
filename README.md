# Green Pastures Memorial

A warm, quiet 3D horse memorial. Walk a sunlit barn aisle, step through the paddock gate, and visit horses remembered on stall doors and pasture plaques.

Inspired by the gentle walk-through feeling of [Light a Paw](https://lightapaw.com), with an equestrian barn and golden-hour pasture.

## What visitors can do

- Walk the barn and pasture on desktop or phone
- Open a memorial to read the tribute, leave a free tribute (a carrot at barn stalls, or apples or wildflowers at the paddock and pasture), and sign the guestbook
- Add a horse with no account: one main portrait is free, barn stall or paddock plaque, stall door style, and a free Golden Glow preview
- Optionally unlock extra photos with a photo pack: +1 Extra Photo for $1.99, or a Memory Album Pack — up to 6 photos for $1.99, then browse them in the memorial gallery
- Optionally leave a private email to receive a direct link back to that horse
- Browse or search every horse, share a direct link, and report a memorial or guestbook note
- Open the Tack & Tribute Shop from a memorial to buy paid gifts such as saddles, ribbons, treats, halters, a hanging treat ball, lead ropes, and a bale of hay. Halters, treat balls, and ropes hang on hooks around the horse's framed portrait.

Creating a memorial, leaving a simple carrot (barn stalls) or an apple or wildflowers (paddock and pasture), and signing the guestbook are free. The Memorial Lantern is a $0.99 shop keepsake. One main portrait is free with every memorial. Extra photo packs and shop items are optional paid add-ons. Halters, hanging treat balls, and ropes appear on brass and iron hooks around the portrait on the stall door or fence post. When `STRIPE_SECRET_KEY` is set, checkout goes through Stripe and the gift or photo pack is added only after payment succeeds. Without that key, checkout stays a preview so the app can still run locally. Live email sending will hook up to Resend or Postmark on launch.

Stripe webhook endpoint: `POST /api/stripe/webhook`. Set `STRIPE_WEBHOOK_SECRET` so paid checkouts are fulfilled even if the visitor does not return to the site. Do not commit Stripe keys.

Memorials, extra photos, tributes, guestbook notes, shop gifts, photo-pack purchases, optional emails, and uploaded photos are stored in the published Postgres database when `DATABASE_URL` is set. On this machine, the same records fall back to local SQLite and the `uploads/` folder. Emails and private edit keys are never returned by the public memorial API.

## Run locally

```bash
npm install
npm run build
npm start
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000).

For development with hot reload:

```bash
npm run dev
```

The Vite app runs on port 5173 and proxies `/api` and `/uploads` to the server on port 3000.

## Render

- Build command: `npm install && npm run build`
- Start command: `npm start`
- Health check path: `/healthz`
- The server listens on `0.0.0.0` and uses `PORT` when Render sets it.
- Set `DATABASE_URL` to a Render Postgres database so memorials and photos survive restarts. Without it, the app uses local SQLite, which does not persist on Render's ephemeral disk.
- Set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` for live checkout. The webhook path is `/api/stripe/webhook`.

## Controls

- Desktop: WASD or arrow keys to walk, drag to look, click a stall or plaque
- Phone: tap the ground to walk, use the on-screen arrows, drag to look
- Quick jump: Barn Aisle, Paddock Gate, Pasture

## Data

- Published app: Postgres via `DATABASE_URL`, with schema in `migrations/` and uploaded photos stored with the memorial records
- Local fallback: SQLite database `data/greenpastures.db` and uploaded photos in `uploads/`
- Sample memorials are seeded the first time the server starts against an empty database
