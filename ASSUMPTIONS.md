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

### Prisma-generated files removed

`prisma init` wrote `AGENTS.md`, `CLAUDE.md`, `.agents/`, `.windsurf/`,
`.claude/` and `skills-lock.json` into the repository (~485 KB of AI-assistant
instruction files). Prisma was dropped along with the SQLite plan, and these
artifacts were removed with it. They were never part of this project.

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

## Open — decided when the dataset lands

These depend on the actual shape of `transactions.json` and are recorded here
so they are not silently assumed:

- Transaction field names, date format, and currency representation
- The set of categories and payment statuses (derived from the data, not
  invented)
- Whether amounts are stored as integer minor units (paise) or `NUMERIC`
- Per-transaction coin cap — provisionally **50 coins** (i.e. coins stop
  accruing above ₹5,000 on a single payment)
- The 4–6 item reward catalogue
- Pagination vs virtualization for the table
