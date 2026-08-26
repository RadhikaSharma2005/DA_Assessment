# AI usage

An account of where AI was used building this, what it produced, and what
was checked rather than taken on trust.

> If the brief specifies a particular format for this file, that wins over
> the structure here.

---

## Tool

**Claude (Anthropic), via Claude Code** — used throughout, in a
conversational loop: describe the intent, review the output, correct it,
re-run. It had access to the terminal, the filesystem, a browser for
verifying rendered pages, and the local Postgres instance.

No other AI tools were used. No code was copied from an existing project
or template beyond `create-next-app`'s scaffold, which was then largely
replaced.

---

## Where it was used

**Heavily**

- The design system in `frontend/src/components/ui/` — Button, Card,
  Badge, Table, Modal, Input, Select, Pagination, StatCard, Skeleton,
  Spinner, Avatar — and their CSS
- `db/schema.sql`, the SQLAlchemy models, and the repository queries
- The data-cleaning pipeline in `scripts/load_transactions.py`
- The reward illustrations in `RewardArt.tsx`, which are hand-drawn SVG
  paths written directly rather than traced from an asset
- These documents

**Collaboratively, with direction changing the output**

- The visual design. Several passes were rejected or reverted: a magnitude
  bar under each amount, a click-anywhere-to-expand chart card, and a
  photograph in the redeem dialog were all built and then removed as not
  earning their place. The reverts are in the commit history.
- The reward catalogue's imagery, which moved from line icons to full
  illustrated scenes to photographs across three iterations

**Barely, or not at all**

- The product decisions in [ASSUMPTIONS.md](ASSUMPTIONS.md) — which rows
  to reject, what the coin cap should be, whether pending payments count
  as spend. AI surfaced the trade-offs; the calls were made deliberately
  and are argued in that file.
- Scope. What to build first, what to cut, and when something was good
  enough.

---

## What was verified rather than trusted

This is the part that matters. AI-written code was wrong in ways that
looked right, and every one of these was caught by running it, not by
reading it.

| Problem | How it surfaced |
| --- | --- |
| **FastAPI silently ignored two filters.** With three query-parameter models on one route, `category` and `status` vanished from the OpenAPI schema and returned all 9,813 rows. No error. | A `status=SUCCESS` query returned a `FAILED` row. Isolated with a minimal reproduction. |
| **Sorting only reordered the visible page.** The order was filter → paginate → sort. | Checked the top amount against the dataset maximum; they disagreed. |
| **`date_trunc` in an index.** Postgres rejects it — it is `STABLE`, not `IMMUTABLE`. | The schema failed to apply on first run. |
| **asyncpg cannot run a multi-statement script** through a prepared statement. | `cannot insert multiple commands into a prepared statement`. |
| **Database failures escaped the error envelope.** SQLAlchemy does not wrap connection-time authentication errors, so the handler never matched. | Ran the API with a deliberately wrong password and saw a bare `Internal Server Error`. |
| **A blank chart.** Recharts measures its container once at mount; mounting after data arrived meant it latched onto 0×0. | Counted rendered SVG elements — one chart was missing. |
| **`text-overflow: ellipsis` did nothing** in a table cell without `table-layout: fixed`. | Measured the table against its container at 360px. |
| **A `Transaction` type missing its `status` field**, immediately used by the coin calculation. | TypeScript flagged it. |
| **`sslmode=require` would have broken every hosted deploy** — asyncpg rejects the parameter libpq uses. | Tested the DSN transformation before deploying, not after. |
| **A debug panel would have shipped to production.** The failure simulator had no environment gate. | Caught on review, before deploying. |

Claims in this repository are backed by measurement where measurement was
possible: the concurrency lock was tested with two simultaneous requests,
the search debounce by counting network requests during typing, the
responsive layout by enumerating elements overflowing the viewport, and
the chart palette by running it through a colour-vision-deficiency
validator.

---

## What it got wrong that shaped the result

**It over-built before being asked.** Early on it produced roughly 1,800
lines of components in one pass — good code, but too fast to learn from
and too much to review properly. The working pattern changed after that to
explain-then-implement, and that is visible in the commit history as a
shift from very large commits to smaller ones.

**It mis-attributed its own work.** It recorded in `ASSUMPTIONS.md` that
Prisma had generated two files which `create-next-app` had actually
created. Caught by reading the scaffold's own commit.

**It measured wrongly and drew the wrong conclusion.** While verifying the
amount bars it multiplied `getBoundingClientRect().width` by the CSS
transform scale — but the rect already reflects the transform — and
reported a fix as not working when it was.

---

## Honest summary

Most of the code here was written by AI. The parts worth judging are the
ones it did not decide: what to build, what to reject, which trade-offs
were acceptable, and what to verify before believing it. Nearly every bug
listed above was found by running the software rather than by reading it,
which is the habit this project was built on.
