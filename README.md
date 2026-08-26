# Tally

A credit-card companion app: pay your bills, earn reward coins, and see
where your money actually goes.

- **Frontend** — Next.js 16, React 19, TypeScript, CSS Modules
- **Backend** — FastAPI, SQLAlchemy 2.0 (async), asyncpg
- **Database** — PostgreSQL

Every product decision the brief left open is recorded, with reasoning, in
[ASSUMPTIONS.md](ASSUMPTIONS.md).
[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) covers putting it online.

---

## Prerequisites

| | Version |
| --- | --- |
| Node | 20 or newer |
| Python | 3.11 or newer |
| PostgreSQL | 16 or newer, running locally |

Put the provided `transactions.json` in `data/` before seeding.

---

## Setup

### 1. Backend

```bash
cd backend
python -m venv .venv
```

```bash
.venv\Scripts\python.exe -m pip install -r requirements.txt
```

Copy the environment template and fill in your PostgreSQL password:

```bash
copy .env.example .env
```

`DATABASE_URL` is the only value you must change:

```
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/tally
```

### 2. Create the schema and load the data

**One command.** It creates the database if it does not exist, applies
`db/schema.sql`, seeds the reward catalogue, and bulk-loads every
transaction from `data/transactions.json`:

```bash
.venv\Scripts\python.exe -m scripts.seed
```

It is idempotent — every table is dropped and recreated, so running it
twice leaves the same state as running it once.

The script prints what it loaded: row count, date range, amount range, and
every distinct category, status and payment method. Nothing in the backend
hardcodes those values, so this output is the record of what is in the
database.

### 3. Run the API

```bash
.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

- API — http://localhost:8000
- Interactive docs — http://localhost:8000/docs
- Health check — http://localhost:8000/health

### 4. Run the frontend

```bash
cd frontend
npm install
```

```bash
npm run dev
```

http://localhost:3000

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
| `POST` | `/api/v1/rewards/redeem` | Redeem a reward |

Filtering, sorting and pagination all happen in PostgreSQL. The full
dataset never reaches the browser.

Every analytics endpoint accepts the same filter parameters as the
transaction list, which is what keeps the charts and the table describing
the same selection.

### Error contract

Every expected failure returns the same envelope:

```json
{
  "error": {
    "code": "INSUFFICIENT_BALANCE",
    "message": "Balance is 120, this reward costs 400.",
    "details": { "balance": 120, "required": 400, "shortfall": 280 }
  }
}
```

Clients branch on `code`, never on `message`, so copy can change without
breaking logic.

| Status | Code | Meaning |
| --- | --- | --- |
| 404 | `TRANSACTION_NOT_FOUND` | No transaction with that id |
| 404 | `REWARD_NOT_FOUND` | No reward with that id |
| 409 | `REWARD_UNAVAILABLE` | Reward exists but is withdrawn |
| 422 | `INSUFFICIENT_BALANCE` | Well-formed, but too few coins |
| 422 | `VALIDATION_ERROR` | Invalid query or body parameters |

---

## Project structure

```
tally/
├─ data/                     transactions.json goes here
│
├─ backend/
│  ├─ db/schema.sql          the schema, hand-written and annotated
│  ├─ scripts/seed.py        one-command setup + load
│  └─ app/
│     ├─ api/v1/             ROUTES — HTTP only
│     ├─ services/           BUSINESS LOGIC — raises domain errors
│     ├─ repositories/       DATA ACCESS — all SQL lives here
│     ├─ schemas/            Pydantic request/response models
│     ├─ db/                 engine, session, ORM models
│     └─ core/               config, domain errors
│
└─ frontend/
   └─ src/
      ├─ app/                routes (Next.js App Router)
      ├─ components/
      │  ├─ ui/              DESIGN SYSTEM — domain-free, reusable
      │  ├─ transactions/    feature components
      │  ├─ analytics/       charts
      │  ├─ rewards/         catalogue and redemption
      │  └─ layout/          app shell
      ├─ styles/tokens.css   every colour, space and size in the app
      ├─ lib/                formatting, filtering, API client
      └─ types/
```

The backend's three-way split — `api/`, `services/`, `repositories/` —
means routes never build SQL and business rules never mention HTTP.

On the frontend, `components/ui/` never imports from a feature folder. The
dependency arrow points one way: `app/` → `components/transactions/` →
`components/ui/`.

---

## Notes on the frontend

A short guide for anyone new to Next.js is in
[docs/FRONTEND_GUIDE.md](docs/FRONTEND_GUIDE.md) — routing, server vs.
client components, the token system, and the CSS techniques used.

[docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md) is the walkthrough script for
the demo video.

**No component stylesheet contains a raw colour.** Verify it:

```bash
grep -rnE "#[0-9a-fA-F]{3,8}" frontend/src/components/
```

---

## Useful commands

Type-check the frontend without building:

```bash
npx tsc --noEmit
```

Production build:

```bash
npm run build
```

Re-seed from scratch:

```bash
.venv\Scripts\python.exe -m scripts.seed
```
