# Tally

A credit-card companion app: see where your money goes, earn reward coins
on the payments that settle, and spend them.

**Live:** https://da-assessment.vercel.app
**API docs:** https://da-assessment.onrender.com/docs

---

## What it does

**Transactions** — 9,813 payments in a table that stays responsive with
the full set loaded. Filter by category, status, date range and amount,
all combinable; search merchants as you type; sort by date, amount or
merchant. Click a row for the full detail.

**Spend analytics** — spending by category and a month-by-month trend.
Clicking a chart filters the table, and filtering the table reshapes the
charts. Both directions.

**Rewards** — one coin per ₹100 on settled payments, capped at 50 per
payment. The balance is visible on every page. Six rewards to redeem
against, with a select → confirm → done flow that recovers cleanly when
the server refuses.

Every figure is computed in PostgreSQL. The browser holds 25 rows, never
9,813.

---

## Stack

| | |
| --- | --- |
| Frontend | Next.js 16, React 19, TypeScript, CSS Modules |
| Charts | Recharts |
| Request state | TanStack Query |
| Backend | FastAPI, SQLAlchemy 2.0 (async), asyncpg |
| Database | PostgreSQL 17 |

Six runtime dependencies on the frontend. **No styling library** — all CSS
is hand-written over the design tokens in `src/styles/tokens.css`, and the
table is built from scratch.

---

## Local setup

Needs **Node 20+**, **Python 3.11+**, and **PostgreSQL 16+** running
locally.

### 1. Database and API

```bash
cd backend
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
```

```bash
copy .env.example .env
```

Open `.env` and put your PostgreSQL password in `DATABASE_URL`. That is
the only value you need to change.

**One command creates the database, applies the schema, and loads the
data:**

```bash
.venv\Scripts\python.exe -m scripts.seed
```

It creates the database if absent, applies `db/schema.sql`, seeds the
reward catalogue, cleans the dataset and bulk-loads it. It is idempotent —
running it twice leaves the same state as running it once. Expect a report
of what was loaded and what was rejected.

```bash
.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

API on http://localhost:8000, browsable docs at **/docs**.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

http://localhost:3000

No environment file is needed locally — the client defaults to
`http://localhost:8000/api/v1`.

---

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/v1/transactions` | List, filter, sort, paginate |
| `GET` | `/api/v1/transactions/facets` | Distinct filter values and bounds |
| `GET` | `/api/v1/transactions/{id}` | One transaction |
| `GET` | `/api/v1/analytics/summary` | Headline figures |
| `GET` | `/api/v1/analytics/by-category` | Spend per category |
| `GET` | `/api/v1/analytics/monthly` | Spend per month |
| `GET` | `/api/v1/rewards` | Reward catalogue |
| `GET` | `/api/v1/rewards/balance` | Coin balance |
| `POST` | `/api/v1/rewards/redeem` | Redeem, with validation |

Every expected failure returns the same envelope, so a client has one
error contract to handle:

```json
{
  "error": {
    "code": "INSUFFICIENT_BALANCE",
    "message": "Balance is 120, this reward costs 400.",
    "details": { "balance": 120, "required": 400, "shortfall": 280 }
  }
}
```

| Status | Code | Meaning |
| --- | --- | --- |
| 404 | `TRANSACTION_NOT_FOUND` / `REWARD_NOT_FOUND` | No such record |
| 409 | `REWARD_UNAVAILABLE` | Exists, but withdrawn |
| 422 | `INSUFFICIENT_BALANCE` | Well-formed, but too few coins |
| 422 | `VALIDATION_ERROR` | Invalid query or body |
| 503 | `DATABASE_UNAVAILABLE` | Database unreachable |

---

## What the data turned out to be

The supplied dataset is not clean, and handling that is a real part of
this build. **9,813 of 10,000 rows load.**

Repaired: five different timestamp formats normalised to UTC — including
epoch milliseconds and `DD/MM/YYYY`, which was identified as day-first
because the first field reaches 31 — plus 200 missing categories labelled,
20 amounts arriving as strings, and 25 lowercase statuses.

Rejected, and written to `data/rejected_transactions.json` with a reason
rather than silently dropped: 148 negative amounts, 38 duplicate ids, and
one value of 999,999,999.

Reproduce the full report without touching the database:

```bash
.venv\Scripts\python.exe -m scripts.load_transactions --dry-run
```

---

## Done

- Transactions table on the full dataset — filter, search, sort, paginate,
  all server-side
- Hand-built table: sticky header, sortable columns, keyboard-navigable
  rows, and loading, empty and error states
- Hand-built modal with a focus trap, Escape to close, and focus returned
  to the trigger
- Both charts, with **two-way** filtering between charts and table
- Coin balance visible on every page; six-reward catalogue; redeem flow
  with an optimistic update that rolls back on failure
- Backend split into routes, services and repositories
- PostgreSQL schema with generated columns, indexes, and a one-command
  seed
- Row-level locking on redemption, verified against concurrent requests
- Design tokens, dark mode, responsive to 360px
- Data cleaning with a quarantine file

## Not done

- **No automated tests.** The behaviour was verified by hand and by
  instrumenting the running app — the concurrency lock with two
  simultaneous requests, the debounce by counting network calls — but none
  of that is repeatable by a reviewer. This is the largest gap.
- **No demo video.** The deployed link stands in for it; a walkthrough
  script is written up in [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md) if
  one is wanted.
- **No authentication.** A single demo user, created by the seed. Every
  query is already scoped by `user_id`, so adding auth means changing
  where that id comes from and nothing else.
- **Category filter is single-select.** The API and data model both accept
  an array; only the dropdown is limited.
- **Payment method is not filterable.** The data has four and the API
  supports it; the brief asked for payment *status*, so it was left out.
- **No route-level `loading.tsx` or `error.tsx`.** Components handle their
  own states, but an unhandled route error falls back to Next's default
  page.

## Known issues

- **187 rows are excluded that arguably should not be.** 148 have negative
  amounts and are almost certainly refunds — all are `SUCCESS`, across 48
  merchants and every category — but nothing in the data confirms it, so
  they were set aside rather than guessed at. A further 38 lose out to a
  duplicate id. A surrogate primary key plus a signed amount column would
  take acceptance from 9,813 to 9,999. Reasoning in
  [DECISIONS.md](DECISIONS.md).
- **Local development ran on PostgreSQL 17, not 18.** The brief permits 16
  or newer, and no Docker was available to install 18 on the development
  machine. The deployed database on Neon is **PostgreSQL 18.6**, so the
  live system runs the version the brief asks for; only local development
  differs.
- **Reward photographs are hotlinked from Unsplash.** With no network they
  fail, and each card falls back to a drawn illustration — the page still
  looks finished, but it is not the intended appearance.
- **A hydration warning appears if you have a form-filler extension.** It
  is caused by the extension stamping `fdprocessedid` onto form controls
  before React hydrates, not by this code. It does not appear in a
  production build or in a browser without extensions.

---

## Documents

| | |
| --- | --- |
| [ASSUMPTIONS.md](ASSUMPTIONS.md) | Product calls where the brief was open |
| [DECISIONS.md](DECISIONS.md) | Technical choices, and why |
| [AI-USAGE.md](AI-USAGE.md) | Where AI was used and what was verified |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Putting it online |
| [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md) | Walkthrough script |
| [docs/FRONTEND_GUIDE.md](docs/FRONTEND_GUIDE.md) | Frontend architecture |

---

## Project structure

```
tally/
├─ data/                      transactions.json
│
├─ backend/
│  ├─ db/schema.sql           the schema, hand-written and annotated
│  ├─ scripts/
│  │  ├─ seed.py              one-command setup and load
│  │  └─ load_transactions.py the cleaning pipeline
│  └─ app/
│     ├─ api/v1/              ROUTES — HTTP only
│     ├─ services/            BUSINESS LOGIC — raises domain errors
│     ├─ repositories/        DATA ACCESS — all SQL
│     ├─ schemas/             Pydantic request/response models
│     ├─ db/                  engine, session, ORM models
│     └─ core/                config, domain errors
│
└─ frontend/src/
   ├─ app/                    routes
   ├─ components/
   │  ├─ ui/                  DESIGN SYSTEM — domain-free
   │  ├─ transactions/        table, filters, detail
   │  ├─ analytics/           charts
   │  ├─ rewards/             catalogue and redemption
   │  └─ layout/              header, footer
   ├─ styles/tokens.css       every colour, space and size
   ├─ lib/                    API client and formatting
   └─ types/
```

`components/ui/` never imports from a feature folder. The dependency arrow
runs one way: `app/` → `components/transactions/` → `components/ui/`.

---

## Useful commands

Type-check the frontend:

```bash
npx tsc --noEmit
```

Confirm no component stylesheet contains a raw colour — this returns
nothing:

```bash
grep -rnE "#[0-9a-fA-F]{3,8}" frontend/src/components/
```

Re-seed from scratch:

```bash
.venv\Scripts\python.exe -m scripts.seed
```
