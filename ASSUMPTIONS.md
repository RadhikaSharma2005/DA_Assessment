# Assumptions & Product Decisions

The brief leaves several things open. Every call made here is recorded below
with the reasoning behind it. Entries are added as the build progresses.

---

## Infrastructure

### PostgreSQL 17.5 rather than 18

The brief asks for PostgreSQL 18, with *"16 or newer is fine if your host
doesn't offer 18 yet."* The development machine has no Docker installed and
already runs a **PostgreSQL 17.5** server, so 18 would require a manual
server install. 17.5 is used, which sits inside the stated acceptable range.

Nothing in the schema or queries depends on a version-specific feature, so
moving to 18 is a connection-string change and a re-run of the seed command.

### FastAPI rather than Flask

Both are permitted. FastAPI was chosen because:

- Pydantic models validate request and response bodies declaratively, which
  is exactly what the *"proper validation and error responses"* requirement
  asks for.
- It generates an OpenAPI document and a browsable `/docs` page for free, so
  the API contract is inspectable without reading code.
- Its type annotations mirror the TypeScript frontend, keeping one mental
  model across the stack.

### SQLAlchemy 2.0 (async) + hand-written DDL, no Alembic

The seed script runs an explicit, readable `schema.sql` rather than a chain
of migrations. The brief asks for *"a seed script that sets up the schema and
loads the provided data in one documented command"*, and a single annotated
DDL file makes the schema — tables, types, constraints, indexes — reviewable
at a glance in a way a migration history does not.

Alembic would be the right call for a system that has to evolve a production
database. It is omitted deliberately, not by oversight.

### Monorepo layout

`frontend/` and `backend/` sit in one repository. Two services, one clone,
one README. Nothing is shared between them at build time, so they can be
split later without changes.

### Generated AI-assistant files removed

Two tools wrote assistant instruction files into the repository:

- `create-next-app` produced `AGENTS.md` and `CLAUDE.md`
- `prisma init` produced `.agents/`, `.windsurf/`, `.claude/` and
  `skills-lock.json` (~485 KB)

None describe this project, so all of them were removed. Prisma itself was
dropped along with the SQLite plan.

`AGENTS.md` is rewritten by `next dev` on every run, so it is gitignored
rather than deleted — deleting it only produces the same uncommitted
change again the next time the dev server starts.

---

## Frontend architecture

### CSS Modules + CSS custom properties, not Tailwind

`create-next-app` was run with `--no-tailwind`. The brief states the table is
*"the main place we look at your CSS."* Utility classes would scatter that CSS
across JSX and hide the token system. CSS Modules keep component styles in
readable, co-located `.module.css` files, and CSS custom properties make the
token layer explicit and inspectable in devtools.

**Enforced rule:** no component stylesheet contains a raw colour, hex value,
or font-size. Every value resolves to a `var(--…)` declared in
`src/styles/tokens.css`.

### Two-tier token system

`tokens.css` separates **primitives** (`--c-brand-600`) from **semantic
tokens** (`--action-bg`). Components only ever consume semantic tokens. The
dark theme redefines the semantic layer and never touches primitives, so
theming is one small block rather than a parallel palette.

### Theme resolved in JS before paint, not by a CSS media query

A small blocking script in `layout.tsx` stamps `data-theme` onto `<html>`
from `localStorage`, falling back to the OS preference. This means the dark
palette is declared **once** in `tokens.css` instead of being duplicated
across a `prefers-color-scheme` block and a manual-override block, and it
leaves room for a user-facing theme toggle without restructuring the CSS.

### No `overflow-x: hidden` on `body`

The Next.js template ships with it. It was removed: it conceals horizontal
overflow bugs rather than fixing them, and it breaks `position: sticky` on
the transaction table header — a requirement of this brief. Responsive
problems get fixed where they occur.

---

## Resolved once the dataset arrived

These were held open until the real `transactions.json` was available, so
they were decided from the data rather than guessed:

| Question | Answer | Where |
| --- | --- | --- |
| Field names and date format | 5 timestamp formats, normalised to UTC | Data quality |
| Categories and statuses | 11 categories, 3 statuses | Data quality |
| Amount representation | `NUMERIC(12,2)`, not integer paise | Money is NUMERIC |
| Per-transaction coin cap | 50 coins | Coin rules |
| Reward catalogue | 6 rewards | Rewards |
| Pagination vs virtualization | Server-side pagination | Dashboard behaviour |

---

## Dashboard behaviour

### Pending and failed payments do not count as spend

"Total spent", the category chart and the monthly trend all count settled
payments only. A pending payment has not been charged and a failed one never
will be, so including either overstates spending. The transaction *count*
still covers every status, and the table shows all of them — the money
figures are the ones that exclude non-settled rows.

Failed amounts are struck through and dimmed in the table for the same
reason.

### Coins: 1 per Rs 100, capped at 50 per transaction, settled only

The brief specifies a per-transaction cap but not its value. 50 was chosen,
so coins stop accruing above Rs 5,000 on a single payment. Without a cap a
single large purchase could mint an unbounded balance and the reward
catalogue would be trivially exploitable.

Only successful payments earn. Coins round down: Rs 912.62 earns 9, not 9.13.

The backend is the authority on this — the API returns `coinsEarned` per
transaction and derives the balance. `lib/coins.ts` mirrors the rule so the
UI can explain it without a round trip, never to compute a balance the user
acts on.

### Server-side pagination, not virtualization

Page size is 25. The backend does the filtering, sorting and paging in
Postgres and returns one page, so the browser never holds 10,000 rows and
there is nothing to virtualize.

Virtualization solves the problem of rendering a large list already in
memory. Server pagination means never having that list: the payload stays
around 15 KB rather than ~2 MB, Ctrl+F finds every visible row, and the
announced row count is accurate. Sorting is correct across the whole dataset
rather than reordering whichever rows happen to be loaded.

### Charts and table filter each other

Clicking a donut slice writes a category filter; clicking a month bar writes
a date range. Any filter change — from the chart, the filter bar or the
search box — re-derives the charts, the stat cards and the table together.

This is not wired up as a special case. `DashboardView` owns one piece of
filter state and derives everything else from it, so the views cannot
disagree about what is being shown.

Category colour is deliberately taken from the *unfiltered* dataset. Ranking
colours within the filtered set would repaint the surviving slices whenever
a filter changed, which reads as the data changing rather than the selection
changing.

### Search is debounced by 250 ms

The search box keeps its own local state so typing stays instant, and pushes
the value up once typing pauses. Against the API this is the difference
between one request per pause and one per keystroke.

---

## Data handling

### Field naming

The dataset and Postgres use `snake_case`; the API's JSON and the frontend
use `camelCase`. Conversion happens in exactly one place — the backend's
Pydantic response models — so there is one boundary rather than mixed
spellings throughout.

### Money is NUMERIC, never a float

`amount` is `NUMERIC(12, 2)` in Postgres. `912.62` has no exact binary
floating-point representation, so summing ten thousand such values in
JavaScript drifts. All totals are computed in Postgres and sent to the
browser already aggregated.

`lib/stats.ts` and `lib/analytics.ts` currently sum in JavaScript because the
app still runs on mock data. Both carry a comment saying so and are marked
for deletion once the analytics endpoints exist.

### Mock data is deterministic

`lib/mock-transactions.ts` generates ~240 transactions from a seeded
generator rather than `Math.random()`. The module is evaluated once on the
server during prerender and again in the browser during hydration; random
values would differ between the two and React would report a hydration
mismatch.

---

## Chart palette

Eight categorical hues, assigned by category identity in fixed order and
never cycled. A ninth category folds into "Other" rather than generating a
new hue.

The palette was validated rather than eyeballed: worst adjacent-pair
colour-vision-deficiency separation is dE 9.1 in light and 8.4 in dark
(target >= 8), normal-vision separation 19.6 / 19.3 (floor 15). The dark
values are the same eight hues re-stepped for the dark surface, not an
automatic inversion.

Three of the light-mode hues fall below 3:1 contrast against the surface. The
relief rule applies: the donut ships a legend carrying the rupee value and
percentage beside every swatch, so identity is never conveyed by colour
alone.

---

## Accessibility decisions

- The modal implements a real focus trap: focus moves in on open, Tab and
  Shift+Tab cycle within it, Escape closes, and focus returns to the element
  that opened it. Focus is set in a layout effect rather than a
  `requestAnimationFrame` — RAF callbacks do not fire in a tab that is not
  producing frames, so a modal opened while backgrounded would never receive
  focus.
- Table rows are clickable, so they are also focusable and respond to Enter
  and Space. A `<tr>` cannot reliably render an outline, so keyboard focus is
  drawn as a tinted row plus an inset bar on the first cell.
- Status filter chips are styled from `aria-pressed` rather than a class, so
  the visual state and the announced state cannot drift apart.
- A skip link precedes the header.
- `prefers-reduced-motion` is honoured. The spinner and skeleton override the
  global reset rather than inheriting it, since a frozen spinner reads as
  broken.

---

## Rewards

### The catalogue

Six rewards, spanning vouchers, cashback and a subscription. Costs are set
so a typical balance affords roughly half of them: an aspirational tier is
what gives the coin balance a purpose beyond decoration.

| Reward | Cost | Value |
| --- | --- | --- |
| Rs 100 cafe credit | 400 | Rs 100 |
| Rs 250 food voucher | 950 | Rs 250 |
| One month of streaming | 1,800 | Rs 499 |
| Rs 500 statement cashback | 3,500 | Rs 500 |
| Rs 1,000 shopping voucher | 6,800 | Rs 1,000 |
| Rs 2,000 travel credit | 13,000 | Rs 2,000 |

The travel credit is deliberately marked unavailable, so the 409 path has a
real reward to point at rather than a hypothetical one.

An unaffordable reward shows a progress bar and a "N coins to go" line
instead of simply being disabled. A dead end becomes a target.

### Optimistic deduction with rollback

The brief requires that a failed redeem not leave the balance wrong. The
flow is:

1. The user confirms. The balance is deducted **immediately**, so the header
   responds without waiting for the network, and `applyOptimistic` returns a
   rollback closure.
2. On success, the balance is replaced with the **server's** `balanceAfter`,
   not the locally computed figure. If the two ever disagree, the server is
   right and this is where they reconcile.
3. On any failure, the rollback runs before anything else — before the error
   is stored, before the phase changes. The balance can never be observed in
   a wrong state.

The rollback captures the previous value rather than adding the cost back.
Those differ if anything else changed the balance in between, and restoring
a remembered value is correct in both cases.

`close()` also calls the rollback defensively, so a dialog dismissed with a
request still in flight cannot strand a deduction.

While a redemption is in flight the header balance is dimmed, every reward
card is disabled, and the dialog refuses both Escape and backdrop dismissal
— the outcome is not yet known, and letting the user walk away mid-flight
would leave them unsure whether it went through.

### Error codes, and when a retry is offered

The mock client mirrors `backend/app/core/errors.py` exactly:

| Status | Code | Cause |
| --- | --- | --- |
| 404 | `REWARD_NOT_FOUND` | The id does not exist |
| 409 | `REWARD_UNAVAILABLE` | Exists, but withdrawn |
| 422 | `INSUFFICIENT_BALANCE` | Well-formed, impossible given state |
| 503 | `NETWORK_ERROR` | Server unreachable |

422 rather than 400 for an insufficient balance: the request is well-formed
and understood, it simply cannot be processed given current state.

"Try again" appears only for `NETWORK_ERROR` and `INTERNAL_ERROR`. Too few
coins, or a reward that does not exist, will fail identically on every
attempt — offering a retry there would be a lie.

The UI branches on `code`, never on the message text, so copy can change
without breaking logic.

### The failure simulator (removed)

The rewards page briefly carried a panel that armed the next redemption to
fail, so the rollback could be seen rather than taken on trust.

It has been removed. It was never gated on the environment, so it would
have shipped to users — a control inviting them to break their own
redemption, above copy promising it would be gone. A development
affordance that reaches production is worse than not having built it.

The rollback itself is unchanged and still covered: `RewardsView.submit`
undoes the optimistic deduction before it stores the error or changes the
phase. It can still be exercised by stopping the API, which produces a
real network failure, or by requesting a withdrawn reward — the travel
credit returns 409 for exactly this reason.

### Balance state lives above both header and page

`CoinBalanceProvider` sits in the root layout, wrapping the header and every
page. A redemption on `/rewards` updates the figure in the header without
either component knowing the other exists.

The balance carries `aria-live="polite"`, so a screen reader announces the
new figure after a redemption rather than leaving the user to go looking for
it.

---

## Performance at 10,000 rows

The mock dataset was raised from 240 to **10,000 transactions**, matching
the size of the real seed data, so the dashboard is exercised at production
scale rather than at a comfortable sample. Everything below was measured on
a production build, not `next dev` — dev double-renders under StrictMode and
roughly quadruples every figure.

### Correctness bug found: sorting only reordered the current page

The original order of operations was **filter -> paginate -> sort**: the
table received 25 rows and sorted those. "Sort by amount descending" showed
the largest amounts *on page one*, not the largest overall.

Fixed by lifting sort state out of `TransactionTable` into `DashboardView`,
so the order is now **filter -> sort -> slice**. Verified: the top amount is
now Rs 41,902, the true maximum across all 10,000 rows, and toggling gives
Rs 81, the true minimum.

`TransactionTable` is now controlled with respect to sort. It has no
business sorting, because it only ever sees one page.

### Measured results

| Interaction | Before | After | Worst single task |
| --- | --- | --- | --- |
| Next page | 54 ms | 0 ms | - |
| Sort 10,000 rows | 127 ms | 0 ms | - |
| Filter by category | 210 ms | 110 ms | 57 ms |

"Before" and "After" are total main-thread blocking time, measured with a
`PerformanceObserver` on `longtask` entries.

### What the two fixes were

**1. Memoised the expensive children.** Paging the table cost 54 ms because
both charts re-rendered — despite their data being unchanged. Opening the
detail modal did the same. `CategoryChart`, `MonthlyTrendChart` and
`TransactionTable` are now wrapped in `React.memo`, and the callbacks passed
to them are `useCallback`-stable. An inline arrow would defeat the memo
entirely, since it compares props by reference.

That alone took paging and sorting to zero measurable blocking.

**2. Filtering runs inside `startTransition`.** Filtering genuinely has to
re-derive both charts, the stat cards, the sort and the page, and that work
cannot be memoised away. Marking it non-urgent lets React render it at low
priority and interrupt it for anything more pressing — a keystroke, a click.

The total time barely moves. The distribution is what changes: one 210 ms
freeze becomes two interruptible ~57 ms slices, which is the difference
between a dropped frame and a stutter. The results region dims while the
transition renders, so the view reads as updating rather than frozen.

### What is deliberately not optimised

The table renders 25 rows regardless of dataset size, so there is nothing to
virtualize. Filtering and sorting still run in the browser only because the
app is on mock data; both become a `WHERE` and an `ORDER BY` once the API is
connected, at which point the browser stops seeing more than one page and
these numbers stop mattering.

---

## Data quality

The supplied dataset is not clean. `backend/scripts/load_transactions.py`
normalises what can be normalised, rejects what cannot, and writes every
rejected row to `data/rejected_transactions.json` so nothing is discarded
silently.

Run `python -m scripts.load_transactions --dry-run` to reproduce the report
below without touching the database.

**10,000 read -> 9,813 accepted, 187 rejected.**

### Repaired in place

| Rows | Problem | Resolution |
| --- | --- | --- |
| 1,961 | Timestamp carries a `+05:30` offset | Converted to UTC |
| 1,007 | Timestamp is an integer | Epoch **milliseconds** -> UTC datetime |
| 841 | Timestamp is `12/10/2025 16:24:49` | Parsed as **DD/MM/YYYY** |
| 715 | Timestamp is date-only, `2025-07-03` | Midnight UTC |
| 200 | Category null, missing, or empty | Labelled `Uncategorised` |
| 25 | Status is lowercase `success` | Upper-cased |
| 20 | Amount is a string, `"5065.00"` | Parsed to `Decimal` |

**DD/MM vs MM/DD was decided from the data, not guessed.** In the 841
slash-format values the first field reaches 31 and the second never exceeds
12, so the first field can only be the day.

**Integer timestamps are milliseconds, not seconds.** Decoding the minimum
and maximum as milliseconds gives 2025-06-30 and 2026-07-15, consistent
with the rest of the feed; as seconds they would land in 1970.

**Date-only values become midnight UTC.** Inventing a time of day would
fabricate precision the source does not have.

**Missing categories are labelled, not dropped.** The spending is real even
when its classification is absent; discarding 200 transactions would
understate every total on the dashboard. They appear as a distinct
`Uncategorised` slice rather than being silently folded into another
category.

### Rejected

| Rows | Problem | Reasoning |
| --- | --- | --- |
| 148 | Amount is negative | See below |
| 38 | Duplicate `id` | See below |
| 1 | Amount is 999,999,999.00 | Implausible for a consumer card |

**Negative amounts (148 rows).** These could be refunds, but nothing in the
data corroborates that reading: the status vocabulary is only
`SUCCESS` / `PENDING` / `FAILED`, with no `REFUND` or `REVERSAL` marker. A
spend dashboard reporting negative spend is misleading, and inventing a
refund concept the source never expresses would be a bigger assumption than
setting them aside. They are quarantined with their reason recorded, so the
decision is reversible.

**Duplicate ids (40 ids, 80 rows).** The collisions are *not* repeated
rows — the same id carries a different merchant, amount and date:

```
TXN2025000336  ACT Fibernet   Rs 3,133.69  2026-03-07
TXN2025000336  McDonald's     Rs   655.81  2026-03-26
```

Since `id` is the primary key only one can be kept. First occurrence wins,
which makes the outcome depend on file order rather than on anything
arbitrary, and the loser is quarantined with the row it collided with
recorded. Minting a synthetic suffix was rejected: it would invent an
identifier the payment provider never issued.

Only 38 appear in the rejection tally because two of the 80 also carried a
bad amount and were caught earlier in the pipeline.

**The implausible amount.** One row at 999,999,999.00 — a placeholder, not
a purchase. Left in, it would dominate every chart and shift the average by
two orders of magnitude. The threshold is Rs 10,00,000.

### What the accepted data actually contains

| | |
| --- | --- |
| Date range | 2025-06-30 to 2026-07-15 |
| Amount range | Rs 121.00 to Rs 742,350.00 |
| Total value | Rs 7,05,56,736.66 |
| Statuses | SUCCESS 8,613 · FAILED 700 · PENDING 500 |
| Payment methods | Netbanking 2,535 · Credit Card 2,450 · UPI 2,434 · Debit Card 2,394 |
| Categories | 11, including `Uncategorised` |
| Merchants | 49 distinct |

Two of these contradicted earlier assumptions and were corrected:

- **Payment method is not always "Credit Card."** There are four, split
  roughly evenly. It is therefore a real filter dimension, not a constant.
- **Categories are `Food & Dining`, not `Food & Drink`,** and the set
  includes `Education`, `Insurance` and `Travel`, which the mock data did
  not have. The frontend never hardcoded them — filter options come from
  `/transactions/facets`, which reads the distinct values back out of the
  database — so no frontend change was needed.

---

## Frontend on the live API

The frontend now reads everything from the backend. The client-side
filtering, sorting, aggregation and mock dataset are deleted, not disabled
— `lib/mock-transactions.ts`, `lib/filters.ts`, `lib/analytics.ts`,
`lib/stats.ts`, `lib/coins.ts` and `lib/rewards.ts` are gone.

### Filters are query parameters, not array operations

`DashboardView` holds filters, sort and page as state, serialises them into
a query string, and lets Postgres do the work. Verified: one click on a
donut slice issues four requests and every view agrees.

```
/transactions?category=Shopping&sortBy=occurredAt&sortDir=desc&page=1&pageSize=25
/analytics/summary?category=Shopping
/analytics/by-category?category=Shopping
/analytics/monthly?category=Shopping
```

25 rows reach the browser instead of 9,813. The 110 ms filter cost measured
against the mock dataset is gone with the work that caused it.

Every analytics endpoint takes the same filter parameters as the list, which
is what makes the charts and the table describe the same selection by
construction rather than by careful wiring.

### Amounts are typed as `string`, deliberately

Postgres stores `NUMERIC` and Pydantic serialises it as a JSON string.
Typing the field as `string` in TypeScript means `a.amount + b.amount` is a
compile error — which is the point. Money is never summed in the browser;
`Number()` appears only at the point of plotting a chart, on a total the
database already computed.

### Filter options come from `/transactions/facets`

The category list is read from the database, so it cannot drift from what is
stored. This is why discovering that the real data uses `Food & Dining`
rather than `Food & Drink`, and includes `Education`, `Insurance` and
`Travel`, required no frontend change at all.

### React Query configuration

- `staleTime` 60 s — the dataset is static between seeds.
- `refetchOnWindowFocus` off — nothing changes while the tab is blurred.
- `keepPreviousData` — paging keeps the previous page on screen instead of
  flashing an empty table.
- Queries do not retry a 404 or a 422; those fail identically every time.
- **Mutations never retry.** A retry after an ambiguous redemption failure
  risks spending the coins twice.

### The search box issues one request per pause, not per keystroke

Measured: typing "amazon" (6 characters, 40 ms apart) produced **4 requests
in total** — one per endpoint, for the final value. Without the 250 ms
debounce that would have been 24.

### Balance is fetched, and the optimistic deduction is held separately

`CoinBalanceProvider` reads `/rewards/balance` through React Query. The
optimistic deduction is kept as a separate delta rather than written into
the cache: a background refetch landing mid-flight would otherwise overwrite
it, and rolling back would then restore an already-stale figure.

On success the provider commits the server's `balanceAfter`, never a locally
computed number, then revalidates in the background.

### The failure simulator sends a real request

It posts a reward id the server does not have, so the server answers with a
genuine `404 REWARD_NOT_FOUND`. That exercises the real rollback path rather
than a simulated one. Verified end to end: balance 2,55,985 before and after
a failed redemption, and 2,55,985 -> 2,55,585 on a successful one.

---

## Bugs found by wiring it up

Each of these was invisible until the two halves ran together.

**FastAPI supports exactly one query parameter model per route.** With three
— filters, sort, pagination — it silently stops treating any of them as
parameter models and expects scalar parameters named after the arguments
instead. `category` and `status` vanished from the OpenAPI schema and both
filters returned all 9,813 rows. No error, no warning. Caught only because a
`status=SUCCESS` query returned a `FAILED` row.

**Recharts' ResponsiveContainer measures its parent once, at mount.**
Mounting it only after data arrived meant it missed the layout pass, latched
onto 0x0, and rendered a silently blank chart. The container now renders
unconditionally with the loading and empty states drawn over it, so its box
is stable for its whole life. The donut never showed the bug because its
wrapper has fixed dimensions.

**The failure simulator was not single-shot.** It disarmed on success only,
so once it fired every later redemption failed too — while the button still
read "next redeem fails". It now disarms when the attempt begins.
