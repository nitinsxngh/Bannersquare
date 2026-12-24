# BannerSquare

BannerSquare is a Next.js App Router application with a full-viewport board of square product blocks. The local backend uses MySQL for products, votes, accounts, sessions, submissions, and rate limits. Product media is stored outside the public directory and served only after a product is active.

## Requirements

- Node.js 20.9 or newer
- npm 10 or newer
- MySQL 8.0 or newer

## Local setup

1. Start the local MySQL server and set `MYSQL_URL` in `.env.local`. The default is `mysql://root@127.0.0.1:3306/bannersquare`.
2. Initialize the schema and demo catalogue:

   ```sh
   npm run db:seed-demo
   ```

   The setup creates the database and tables, then inserts the 30 launch products without overwriting existing records.
3. Keep `SUBMISSION_RATE_LIMIT_SECRET` set to a random value of at least 32 bytes. Uploads go to `.data/uploads` by default; set `BANNERSQUARE_UPLOAD_DIR` to a persistent directory when needed.
4. Optional Google login requires `NEXT_PUBLIC_GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_ID`, and `GOOGLE_CLIENT_SECRET`. Add `http://localhost:3000/api/auth/google/callback` as an authorized redirect URI in Google Cloud.
5. Start the app:

   ```sh
   npm run dev
   ```

Open `http://localhost:3000`.

## Checks and production commands

```sh
npm run typecheck
npm run lint
npm run build
npm start
```

## Project layout

- `src/app/` — routes, API handlers, metadata, and global styles
- `src/components/` — board and product presentation components
- `src/lib/ads.ts` — typed demo catalogue
- `src/lib/board-layout.ts` — responsive square tiling
- `src/lib/server/` — MySQL repositories, account/session services, votes, and submissions
- `database/schema.sql` — MySQL schema
- `ARCHITECTURE.md` — architecture plan and rollout notes

Product submission validates request size, same-origin requests, authenticated account sessions, image signatures and limits, idempotency, and a MySQL-backed rate limit. Submissions enter `pending_review` and do not appear on the public board until activated. File uploads are kept under `.data/uploads`; active product media is retrieved through an API route that checks product status.

## Production notes

Local disk storage is intended for development or a deployment with a persistent volume. Use a private mounted volume and backups before accepting production uploads. Google OAuth is optional and requires a configured Google OAuth client. Database credentials and Google secrets must remain server-side.
