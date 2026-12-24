# BannerSquare architecture plan

## Current implementation

The app uses the Next.js App Router and TypeScript. The board and product routes are server rendered and read active product records from local MySQL. A small client component measures the viewport and calculates a square-tile cover on resize. Products are ordered by votes, with larger blocks assigned to higher ranks. The number of visible blocks can vary from 3 to 30 to keep every tile square while covering the full viewport. The tiler validates bounds, overlap, and total covered area before rendering.

`next.config.ts` disables the framework identification header and adds clickjacking, MIME sniffing, referrer, permissions, and cross-origin isolation headers. HSTS is emitted only in production. There is intentionally no CSP yet: add a nonce-based policy with the deployment runtime before enabling scripts or accepting third-party content. The board uses code-defined inline position and size styles for validated placements. A strict `style-src` policy needs an intentional nonce/hash or a class-based layout.

## Trust boundaries

- Demo ad records and layout positions are trusted, source-controlled data.
- Future advertiser names, copy, logos, bids, and media must be treated as untrusted input.
- Browser requests must never be the authority for a bid amount, advertiser ownership, slot assignment, or winner.
- Authentication and authorization must be checked close to each data access and mutation, not only in route middleware or UI layouts.
- Secret keys and database credentials must stay server-side. Never prefix them with `NEXT_PUBLIC_`.

## Backend foundation now implemented

- Next.js Route Handler `POST /api/submissions` is an HTTP adapter. Product and submission rules live in server-only services and repositories under `src/lib/server/`.
- MySQL stores products, accounts, sessions, unique product votes, submissions, and distributed IP rate-limit windows. `database/schema.sql` defines indexes and constraints. `npm run db:seed-demo` inserts the default launch catalogue without overwriting existing records.
- Account passwords are hashed with scrypt. Sessions use random opaque tokens; only SHA-256 token hashes are stored in MySQL, and browser cookies are HTTP-only, secure in production, and same-site.
- Submitted media is restricted to PNG, JPEG, and WebP, checked against file signatures, limited to 5 MB per file and 32 MB per request, and written to a private local upload directory using generated immutable names. Media routes only return files linked to active products.
- New listings and higher bid offers are stored as `pending_review`. They cannot directly update the public board or standing holder. The board and product pages read only `active` product rows.
- Database credentials and OAuth secrets are read only by server modules. Rate-limit keys use HMAC hashes, not raw IP addresses.
- Development can fall back to the in-repo demo catalogue when `MYSQL_URL` is absent. The configured app uses MySQL for accounts and data.

## Production system shape

1. **Web layer** — Next.js App Router, server-rendered public board, accessible components, and small client islands only for bid entry or live updates.
2. **Domain layer** — a server-only data-access layer that owns board reads, bid validation, slot sizing, and advertiser authorization. Route handlers validate request shape and call domain operations; they do not contain database policy.
3. **Persistence** — MySQL with versioned SQL migrations. Model advertisers, memberships, boards, placements, vote events, and audit records separately. Store timestamps in UTC and use transactions for ranking mutations.
4. **Bid transaction** — accept a bid only when the authenticated advertiser is authorized for that account and the amount exceeds the current standing bid. Use a database transaction with row locking or serializable retry around the placement so concurrent bids cannot both win. Record every accepted/rejected event with an idempotency key and immutable audit history. The client never supplies the winner or computed block size.
5. **Media** — store uploads in private object storage, validate MIME and dimensions server-side, strip unsafe metadata, use generated immutable object keys, and deliver through an image CDN with a strict remote-image allowlist.
6. **Live board** — publish committed bid/placement changes through a managed event stream (SSE or WebSocket). Persist first, then publish. Include monotonic event versions so clients can detect missed events and refetch.
7. **Caching and latency** — cache public board snapshots at the CDN with a short, explicit revalidation policy. Invalidate affected board cache only after a committed bid. Keep user-specific/account data private and uncached at shared edges. Measure p50/p95 board render, database, and bid-commit latency before choosing regional database replicas or streaming.
8. **Operations** — structured logs with request IDs, traces across Next.js/API/database/event delivery, dashboards for bid conflicts and latency, alerts on error rates, backups with restore drills, and documented incident ownership.

## Security controls before accepting real bids

- Add account recovery, email verification, and MFA before enabling sensitive advertiser/admin workflows.
- Enforce tenant membership and resource ownership in the data-access layer for every read and write.
- Add schema validation, request-size limits, rate limits, abuse controls, and idempotency for bid submissions.
- Use CSRF protections for cookie-authenticated state changes; keep secure, HTTP-only, same-site cookies.
- Add a nonce-based CSP, deployment-specific origin allowlists, and a reviewed CORS policy. Do not trust Proxy/middleware as the sole authorization boundary.
- Add dependency scanning, secret scanning, SAST, database migration review, and a security review of auction concurrency before launch.

## Delivery phases

- **Phase 1 — UI foundation (complete):** typed demo data, responsive full-viewport board, server components, baseline headers.
- **Phase 2 — domain and persistence (foundation complete):** MySQL schema, server-only DAL, active product reads, account sessions, vote transactions, validated pending submissions, local media storage, and distributed submission rate limiting. Admin review remains future work.
- **Phase 3 — identity and advertiser workflow:** OIDC, tenant authorization, validated bid form, audit events, idempotency, rate limiting.
- **Phase 4 — live and media:** safe upload pipeline, CDN delivery, event streaming, cache invalidation, reconnect/refetch behavior.
- **Phase 5 — production readiness:** observability, load and concurrency tests, restore and incident drills, deployment-specific CSP, accessibility review, and security assessment.

## Open product decisions

- Whether accepted bids replace the current standing bid immediately or use an auction window.
- Whether a bid is a single standing offer or a maximum proxy bid.
- Currency and whether the board supports one currency or per-board currencies.
- Tie behavior, bid increment, moderation/review, refund/withdrawal rules, and how vacant spots are handled.
- Whether placement geometry is globally fixed per board or recomputed after every accepted bid.
