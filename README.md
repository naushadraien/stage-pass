# Concert Ticket Booking System (`StagePass`)

An end-to-end Concert Ticket Booking System built with **Next.js (App Router, SSR-first)**, **NestJS**, **PostgreSQL**, **Drizzle ORM**, and **shared Zod contracts** in a **pnpm workspace** monorepo.

---

## 1. Problem Statement & Implemented Scope

This system implements a concert ticket catalog and transactional booking platform designed to prevent double-booking under concurrent load while supporting a global user base in USD (`$`).

### Implemented Features

- **Ticket Catalog & Tiers (USD)**:
  - **VIP**: `$100.00` (`10000` cents)
  - **Front Row**: `$50.00` (`5000` cents)
  - **General Admission (GA)**: `$10.00` (`1000` cents)
- **Live Availability**: Displays remaining ticket quantities per tier and clear `Sold Out` states.
- **Multi-Tier Booking**: Book 1+ tickets across one or more tiers in a single atomic request via REST API and responsive UI.
- **No Double-Booking (Concurrency & Consistency)**: PostgreSQL `READ COMMITTED` transactions, deterministic tier locking order, atomic conditional `UPDATE` predicates, DB-level `CHECK` constraints, and `Idempotency-Key` deduplication.
- **Global Users**: Single currency display in USD (`$`) and UTC ISO-8601 timestamps.
- **Mocked Identities & Simulated Payments**:
  - Mocked global user selector (no authentication subsystem).
  - Deterministic simulated payment outcomes (`success` / `decline`) without real payment gateways or card storage.

### Scope Boundaries & Assumptions

- **Quantity-based tier inventory** is used rather than numbered seat maps (not prescribed by the assignment).
- **Mocked user profiles** are provided for convenience; there is no authentication or authorization layer.
- **Simulated payments** run deterministically inside the booking workflow for testing rollback behavior; no real payment provider is integrated.

---

## 2. Technology Stack & Architectural Rationale

| Layer            | Technology                                                           | Rationale                                                                                                                                                                        |
| ---------------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Monorepo         | `pnpm` workspaces (`apps/*`, `packages/*`)                           | Fast, strict dependency resolution with a single `pnpm-lock.yaml` and no Turborepo overhead.                                                                                     |
| Shared Contracts | `@repo/contracts` (`zod` + `tsc`)                                    | Single source of truth for request/response validation and inferred TypeScript types across API and Web.                                                                         |
| Backend          | NestJS 11 (modular monolith), `nestjs-zod`, Swagger                  | Clean domain boundaries (`concerts`, `tickets`, `bookings`, `payments`, `health`), strict DTO validation, OpenAPI docs at `/api/docs`.                                           |
| Database         | PostgreSQL 16, Drizzle ORM, `pg` (`node-postgres`)                   | Explicit SQL control for atomic conditional `UPDATE`s, `INSERT ... ON CONFLICT DO NOTHING`, and DB-level `CHECK` constraints (preferred over Prisma's higher-level abstraction). |
| Frontend         | Next.js 16 (App Router), React 19, Tailwind CSS v4, TanStack Query   | SSR-first (`force-dynamic`, `cache: 'no-store'`) for fresh inventory; minimal `"use client"` boundaries for interactive checkout and optimistic/idempotent retries.              |
| Quality & CI     | Jest, Supertest, ESLint, Prettier, Husky, commitlint, GitHub Actions | Automated typechecks, linting, unit tests, and real PostgreSQL concurrency integration tests.                                                                                    |

---

## 3. Architecture & Project Structure

```text
concert-booking/
  apps/
    api/                      # NestJS modular monolith + Drizzle ORM
      drizzle/                # Versioned SQL migrations
      src/
        common/               # Global exception filter
        config/               # Zod env validation
        database/             # Drizzle schema, pg pool, migrate & idempotent seed
        modules/
          bookings/           # Atomic multi-tier booking & idempotency
          concerts/           # Catalog & ticket tier availability
          health/             # DB readiness endpoint
          payments/           # Deterministic simulated payment processor
      test/                   # Real PostgreSQL integration & concurrency tests
    web/                      # Next.js App Router (SSR-first)
      src/
        app/                  # Server Component routes (/, /concerts/[id], /bookings/[id])
        components/           # Layout, QueryProvider, reusable UI primitives
        features/             # ConcertCard (RSC) & TicketCheckoutPanel (Client)
        lib/                  # server-api.ts (server-only) & browser-api.ts
  packages/
    contracts/                # @repo/contracts shared Zod schemas & TS types
  docker-compose.yml          # PostgreSQL 16 + test DB initialization
```

### Booking & Concurrency Flow

```mermaid
sequenceDiagram
  autonumber
  participant C as Client (Next.js)
  participant A as NestJS API
  participant DB as PostgreSQL (READ COMMITTED)

  C->>A: POST /api/bookings (Idempotency-Key, items[])
  A->>DB: BEGIN TRANSACTION
  A->>DB: INSERT INTO idempotency_keys ... ON CONFLICT DO NOTHING
  alt Key already exists
    A->>DB: SELECT existing idempotency_keys
    alt Payload hash mismatch
      A-->>C: 409 Conflict (IDEMPOTENCY_KEY_CONFLICT)
    else Same payload
      A-->>C: 201 Created (idempotentReplay: true)
    end
  end
  A->>A: Sort items by ticketTierId ASC (deadlock prevention)
  loop For each requested tier
    A->>DB: UPDATE ticket_tiers SET available = available - qty WHERE id = ... AND available >= qty RETURNING *
    alt 0 rows returned (insufficient stock)
      A->>DB: ROLLBACK
      A-->>C: 409 Conflict (INSUFFICIENT_INVENTORY)
    end
  end
  A->>A: Compute authoritative totalCents from DB rows
  A->>A: Simulate payment (success | decline)
  alt Payment declined
    A->>DB: ROLLBACK
    A-->>C: 402 Payment Required (PAYMENT_DECLINED)
  end
  A->>DB: INSERT bookings and booking_items
  A->>DB: UPDATE idempotency_keys
  A->>DB: COMMIT
  A-->>C: 201 Created (booking, idempotentReplay: false)
```

---

## 4. Database Design & API Endpoints

### PostgreSQL Schema (`apps/api/src/database/schema.ts`)

- **`concerts`**: Event metadata (`id`, `slug` unique, `title`, `artist`, `venue`, `city`, `country`, `starts_at` timestamptz).
- **`ticket_tiers`**: Tier pricing and inventory (`id`, `concert_id` FK, `tier_code`, `price_cents > 0`, `total_quantity >= 0`, `available_quantity >= 0 AND available_quantity <= total_quantity`, unique `(concert_id, tier_code)`).
- **`bookings`**: Confirmed bookings (`id`, `booking_reference` unique, `concert_id` FK, mocked user fields, `status`, `payment_status`, `total_cents > 0`, `currency = 'USD'`).
- **`booking_items`**: Line items (`id`, `booking_id` FK, `ticket_tier_id` FK, `quantity > 0`, `unit_price_cents > 0`, `subtotal_cents > 0`, unique `(booking_id, ticket_tier_id)`).
- **`idempotency_keys`**: Deduplication records (`scope`, `idempotency_key`, `request_hash`, `booking_id`, `response_status`, `response_body`, unique `(scope, idempotency_key)`).

### REST API Endpoints

- `GET /api/health` — API and PostgreSQL readiness check
- `GET /api/concerts` — List all concerts with live ticket tier availability
- `GET /api/concerts/:id` — Get concert details and ticket tiers
- `GET /api/concerts/:id/tickets` — Get live ticket tiers in USD for a concert
- `POST /api/bookings` — Atomic multi-tier booking (requires `Idempotency-Key` header)
- `GET /api/bookings/:id` — Retrieve booking confirmation details
- `GET /api/docs` — Interactive Swagger/OpenAPI documentation

---

## 5. Prerequisites & Running Locally

### Prerequisites

- **Node.js** `>= 20` (tested on `v24.5.0`)
- **pnpm** `10.x` (`10.13.1`)
- **PostgreSQL 16** — either via **Docker & Docker Compose** or an existing **local PostgreSQL** installation

### Step-by-Step Setup (from a clean clone)

1. **Install dependencies:**

   ```bash
   pnpm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env` (and into `apps/api/.env` and `apps/web/.env`):

   ```bash
   cp .env.example .env
   cp apps/api/.env.example apps/api/.env
   cp apps/web/.env.example apps/web/.env
   ```

   _(If using a local PostgreSQL installation instead of Docker, update `DATABASE_URL` and `TEST_DATABASE_URL` in `apps/api/.env` with your local Postgres username and password.)_

3. **Start PostgreSQL:**
   - **Option A — Docker Compose** (creates both `concert_booking` and `concert_booking_test` via `docker/init-db.sql`):
     ```bash
     docker compose up -d
     ```
   - **Option B — Local PostgreSQL**: Ensure your local PostgreSQL server is running on port `5432`. You do not need to manually create `concert_booking` or `concert_booking_test`—`pnpm db:migrate` and `pnpm test:integration` automatically create the target database if it does not exist yet.

4. **Build shared contracts, run migrations, and seed sample data:**

   ```bash
   pnpm --filter @repo/contracts build
   pnpm db:migrate
   pnpm db:seed
   ```

   _(Both `db:migrate` and `db:seed` are safe and non-destructive: `db:migrate` creates the database if missing and applies pending SQL migrations, and rerunning `db:seed` will never overwrite booked inventory.)_

5. **Start the development servers:**
   ```bash
   pnpm dev
   ```
   - **Web App**: `http://localhost:3000`
   - **API**: `http://localhost:4000/api`
   - **Swagger Docs**: `http://localhost:4000/api/docs`

### Build, Lint, Typecheck, and Test Commands

```bash
pnpm build             # Build @repo/contracts, @repo/api, and @repo/web
pnpm typecheck         # Run tsc --noEmit across all workspaces
pnpm lint              # Run ESLint across @repo/api and @repo/web
pnpm test              # Run unit tests (validation, simulated payments)
pnpm test:integration  # Run real PostgreSQL integration & concurrency tests
```

---

## 6. Concurrency, Idempotency & Correctness Design

Why frontend validation or in-memory locks are insufficient:

- Frontend state is advisory and can be bypassed or stale across users.
- In-memory locks fail across multiple API instances/processes.

How correctness is guaranteed in PostgreSQL:

1. **Atomic Conditional Update**: Instead of `SELECT available` followed by `UPDATE`, the API executes `UPDATE ticket_tiers SET available_quantity = available_quantity - $qty WHERE id = $tierId AND concert_id = $concertId AND available_quantity >= $qty RETURNING *`. Under PostgreSQL `READ COMMITTED`, concurrent updates on the same row serialize on the row lock and re-evaluate `available_quantity >= $qty` against the latest committed value.
2. **DB-Level Constraints**: `CHECK (available_quantity >= 0 AND available_quantity <= total_quantity)` acts as a hard backstop against negative inventory.
3. **Deadlock Prevention**: Multi-tier bookings sort `items` by `ticketTierId` ascending before issuing `UPDATE`s, ensuring a consistent lock acquisition order across concurrent transactions.
4. **All-or-Nothing Rollback**: If any tier lacks stock or the simulated payment declines (`402`), the transaction throws and PostgreSQL rolls back all prior decrements in the transaction.
5. **Idempotency**: `POST /api/bookings` atomically claims `(scope, idempotency_key)` via `INSERT ... ON CONFLICT DO NOTHING` before touching inventory. Concurrent duplicate keys block until the first transaction commits (and then replay the saved response) or rolls back (allowing a clean retry). Reusing a key with a different payload hash returns `409 Conflict`.

---

## 7. Production Scalability, High Availability & Latency Design

> **Note:** The metrics below (`99.99%` availability, `~1M` DAU, `~50k` peak concurrent users, `p95 < 500ms`) are **architectural design targets**, not benchmarked claims of this local implementation.

### Traffic & Bottleneck Analysis

- **1,000,000 DAU** & **50,000 peak concurrent users** are mostly _read/browse_ traffic (catalog, availability checks), while _booking writes_ concentrate on hot concert/tier rows during on-sale spikes.
- If 50,000 users browse simultaneously, read traffic can be absorbed at the edge/cache, whereas 5,000+ simultaneous booking writes targeting a single `ticket_tiers` row will contend on that row's lock.

### Achieving 99.99% Availability (~52.6 min downtime/year)

- **Stateless API Tier**: Run multiple NestJS instances behind a managed L7 Load Balancer across multiple Availability Zones (AZs) with `/api/health` readiness probes and zero-downtime rolling/blue-green deploys.
- **Database High Availability**: Managed PostgreSQL with synchronous Multi-AZ standby (automatic failover in <30s), automated daily snapshots + Point-in-Time Recovery (PITR) WAL archiving, and PgBouncer connection pooling to prevent connection exhaustion.
- **Multi-Region Considerations**: For active-active global reads, deploy read replicas and regional edge/CDN caching for concert metadata. Keep writes for a given concert/event pinned to a single primary writer (or partition inventory by concert/shard) to preserve strict linearizable inventory consistency without distributed cross-region locks.

### Achieving Booking Request `p95 < 500ms`

- **Keep Transactions Short**: Never perform external payment gateway network calls inside a PostgreSQL row-lock transaction. In production, use a **two-phase reservation** pattern:
  1. Short DB transaction reserves inventory with a `RESERVED` status + `expires_at` TTL (e.g., 10 minutes).
  2. Client completes payment with Stripe/Adyen asynchronously; webhook confirmation (with webhook idempotency + transactional outbox) transitions `RESERVED -> CONFIRMED`.
  3. Background reaper releases expired reservations back to `available_quantity`.
- **Hot-Row Contention Mitigation**:
  - Use **admission control / virtual waiting room** (token bucket at the edge) during massive on-sale drops so PostgreSQL isn't overwhelmed by thundering-herd lock waits.
  - Optionally **shard hot tier counters** (e.g., 10 sub-buckets per popular tier) to increase write parallelism 10x while maintaining exact total capacity.
- **Read/Write Separation**: Serve `GET /api/concerts` from short-TTL CDN/Redis caches or PostgreSQL read replicas, reserving primary DB connections strictly for `POST /api/bookings`.

---

## 8. Trade-offs & Current Verification Status

- **Trade-off — In-Transaction Simulated Payment**: Because payments are simulated locally without external network latency, running the payment decision inside the DB transaction keeps the local implementation simple and guarantees immediate rollback on decline. In production, this must be replaced by a TTL reservation + async webhook/outbox flow.
- **Verification Status**:
  - `pnpm build`, `pnpm typecheck`, `pnpm lint`, and `pnpm test` (2 suites, 6 unit tests) passed.
  - `pnpm db:migrate` and `pnpm db:seed` (verified idempotent across repeated runs) passed against PostgreSQL 16.
  - `pnpm test:integration` ([bookings.integration-spec.ts](./apps/api/test/bookings.integration-spec.ts)) passed **8/8 tests** against real PostgreSQL, including 100-concurrent-request contention, 2-user single-ticket race, multi-tier rollback, simulated payment decline rollback, and concurrent idempotency replay/conflict checks.
