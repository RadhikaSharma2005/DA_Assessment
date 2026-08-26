# Technical decisions

The engineering choices that shaped this build, and why each one was made.
Product calls — where the brief was vague about *what* to build — are in
[ASSUMPTIONS.md](ASSUMPTIONS.md).

---

## Frontend

### Server-side pagination, not virtualization

**Chosen:** the API returns one page of 25 rows; the browser never holds
the full set.

Virtualization solves the problem of *rendering* a large list you already
have in memory. Server pagination means never having that list. The
payload is ~15 KB instead of ~2 MB, `Ctrl+F` finds every visible row,
screen readers announce an accurate row count, and sorting is correct
across all 9,813 rows rather than reordering whichever ones are loaded.

Virtualization would have been the right call if the dataset had to be
available offline, or if the interaction were continuous scroll rather
than paging.

### `useState` and React Query, not a state library

**Chosen:** local `useState` for UI state, TanStack Query for server
state, one React context for the coin balance.

The distinction that matters is *ownership*. Filters, sort and page are UI
state — they belong to the component that renders the controls, and
`DashboardView` owns all three. Transactions, analytics and rewards are
server state: they are cached copies of something the database owns, and
they need caching, deduplication, background refetching and error handling
that `useState` cannot provide. React Query does exactly that.

Redux or Zustand would add a third concept without removing either of the
first two. The one piece of genuinely shared client state — the coin
balance, needed by both the header and the rewards page — is a context,
which is the smallest tool that fits.

### CSS Modules and custom properties, not Tailwind

**Chosen:** hand-written CSS Modules over a two-tier token system.

The brief says the table is *"the main place we look at your CSS."*
Utility classes would scatter that CSS across JSX and leave nothing to
read. CSS Modules keep each component's styles in one co-located file, and
custom properties make the token layer inspectable in devtools.

The rule that falls out of it: no component stylesheet contains a raw
colour. Verifiable in one command —

```bash
grep -rnE "#[0-9a-fA-F]{3,8}" frontend/src/components/
```

— which returns nothing.

### Two-tier tokens

**Chosen:** primitives (`--c-brand-600`) are never used by components;
only semantic tokens (`--action-bg`) are.

The payoff is the dark theme. Because components reference *roles* rather
than colours, dark mode redefines one small block of semantic tokens and
no component CSS changes at all. A flat token system would need a parallel
palette kept in sync by hand.

### Theme resolved in JavaScript before paint

**Chosen:** a blocking script in `layout.tsx` stamps `data-theme` on
`<html>` from `localStorage`, falling back to the OS preference.

The alternative — a `prefers-color-scheme` media query — requires the dark
palette to be declared **twice**: once in the media query and again for a
manual toggle to override, kept in sync forever. Resolving it before paint
means one declaration and no flash of the wrong theme.

### A generic `Table`, with a separate `TransactionTable`

**Chosen:** `ui/Table` is generic over its row type and takes a column
configuration. `TransactionTable` supplies everything domain-specific.

A table hardcoded to transaction fields is one screen, not a design-system
component. Columns as data rather than markup means the header row and the
cells cannot drift out of sync — both are derived from the same array.

### `table-layout: fixed`

**Chosen:** fixed rather than the default automatic layout.

`text-overflow: ellipsis` silently does nothing in a table cell under
`auto` layout — the browser widens the column to fit the longest content,
so a long merchant name pushes the table past its container instead of
truncating. Fixed layout also lets the browser size columns from the first
row rather than measuring all 25.

### Amounts are typed as `string`

**Chosen:** `amount: string` in the TypeScript model, not `number`.

Postgres stores `NUMERIC` and Pydantic serialises it as a JSON string.
Typing it as `string` makes `a.amount + b.amount` a **compile error**,
which is the point: money is never summed in the browser. `Number()`
appears only where a chart plots a total the database already computed.

---

## Backend

### FastAPI, not Flask

**Chosen:** FastAPI.

Both were permitted. Pydantic validates request and response bodies
declaratively, which is precisely what *"proper validation and error
responses"* asks for; the OpenAPI document and `/docs` page come free, so
the contract is inspectable without reading code; and the type annotations
mirror the TypeScript frontend, keeping one mental model across the stack.

### Three layers: `api/`, `services/`, `repositories/`

**Chosen:** routes handle HTTP, services hold business rules, repositories
own every SQL statement.

Routes never build queries and services never mention status codes.
Services raise domain errors — `InsufficientBalanceError` — and `main.py`
translates those into responses. That means the redemption rules can be
tested without a request context, and the same rules could serve a
different transport unchanged.

### Coins as a generated column

**Chosen:** `coins_earned` is `GENERATED ALWAYS AS (...) STORED` in
Postgres, not computed by the application.

```sql
CASE WHEN status = 'SUCCESS'
     THEN LEAST(FLOOR(amount / 100)::INTEGER, 50)
     ELSE 0 END
```

The earning rule lives in exactly one place and the stored value cannot
drift from it. The seed script physically cannot write a wrong value —
Postgres rejects any attempt to insert the column. It is also indexable,
which makes the balance a fast `SUM`.

The cost: changing the cap needs a schema change rather than a config
edit. Worth it for a rule that must never disagree with itself.

### Balance derived, never stored

**Chosen:** `SUM(coins_earned) − SUM(coins_spent)`, computed on demand.

A stored counter can be written wrongly by any code path that forgets to
update it, and once wrong it has no authority to be corrected against.
Both columns are indexed, so two aggregates are cheap.

### A row lock before reading the balance

**Chosen:** `SELECT … FOR UPDATE` on the user row, then read the balance,
then insert — all in one transaction.

Without it, two simultaneous redemptions both read 500 coins, both approve
a 400-coin reward, and the balance ends at −300. A `CHECK` constraint
cannot express this because the balance spans two tables. The order
matters: the balance is read *after* the lock, since reading first and
locking later leaves the same race open.

Verified: two concurrent requests for a reward the balance affords once
return `201` and `422`, and the balance never goes negative.

### `NUMERIC(12,2)` for money

**Chosen:** exact decimal, not `DOUBLE PRECISION`.

`912.62` has no exact binary floating-point representation. One row is
harmless; summing ten thousand drifts. This is also why every total is
aggregated in Postgres and sent to the browser pre-computed — JavaScript
has only one number type, and it is a float.

### `id TEXT PRIMARY KEY`, using the provider's reference

**Chosen:** the natural key `TXN2025000000` rather than a surrogate.

It is unique, stable, and already how the record is identified upstream.

**This turned out to be wrong.** The dataset contains 40 ids that repeat
with completely different transactions behind them, so the provider's
reference is not actually unique. The consequence is 38 real rows
quarantined rather than loaded. A surrogate `BIGINT` key with
`provider_txn_id` as a non-unique indexed column would keep all of them.
Recorded in the known-issues list rather than quietly fixed, because the
decision and its cost are both instructive.

### Hand-written `schema.sql`, no Alembic

**Chosen:** one annotated DDL file, applied by the seed script.

The brief asks for *"a seed script that sets up the schema and loads the
provided data in one documented command."* A single readable file makes
the tables, constraints, generated columns and indexes reviewable at a
glance in a way a migration chain does not.

Alembic would be right for a database that has to evolve in production.
Omitted deliberately, not by oversight.

### `CHECK` constraints rather than `ENUM` types

**Chosen:** `status TEXT CHECK (status IN (...))`.

Adding a value to a Postgres enum requires a migration and cannot run
inside every transaction context. A `CHECK` is a one-line `ALTER`, and it
rejects unexpected values just as firmly.

### Dirty data quarantined, not dropped

**Chosen:** repair what can be repaired, write the rest to
`data/rejected_transactions.json` with a reason.

Deleting a row destroys the evidence for a judgement call. A quarantine
file means the decision is auditable and reversible without re-fetching
anything. 9,813 of 10,000 rows load; every one of the 187 exclusions is
recorded with its cause.

### One query-parameter model per route

**Chosen:** `TransactionQuery` carries filters, sort and pagination as a
single model.

Not a style preference — **FastAPI supports exactly one query parameter
model per route.** Given two or more it silently stops treating any of
them as parameter models and expects scalar parameters named after the
arguments instead. With three, `category` and `status` disappeared from
the OpenAPI schema entirely and both filters returned all 9,813 rows, with
no error. `TransactionQuery` inherits `TransactionFilters`, so an instance
still works anywhere a filter object is expected.

---

## Infrastructure

### PostgreSQL 17, not 18

The brief asks for 18, with *"16 or newer is fine if your host doesn't
offer 18 yet."* The development machine has no Docker and already runs
17.5, so 18 would mean a manual server install. Nothing in the schema
depends on a version-specific feature.

### Neon for the hosted database

Render's free Postgres is deleted after 30 days. A submission opened five
weeks later would be a dead link. Neon's free tier does not expire.

### Illustrations behind the reward photographs

Photographs are hotlinked from Unsplash's CDN rather than bundled, which
keeps the repository small and redistributes nothing — but it makes the
page depend on a third party. The drawn scenes remain underneath and show
through if a photo fails, so an offline reviewer sees a finished page
rather than six broken images.
