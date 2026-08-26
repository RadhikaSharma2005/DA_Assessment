# Demo script

A three-minute walkthrough, ordered by how the brief says it will be read:

> your frontend engineering … your CSS and UI craft (especially that
> hand-built table, responsiveness, the interaction states, overall
> polish), how the app copes with the full 10k rows and whatever you
> notice in the data, the judgement behind your assumptions and
> decisions, and then the backend and database fundamentals

So: **table and CSS first, backend last.** Not the order you built it in,
and not the order that feels natural — the order they score it in. A
reviewer who stops at ninety seconds should already have seen your best
work.

---

## Before you record

- [ ] Both servers running — API on **8000** (see the note at the bottom), frontend on **3000**
- [ ] Reload `/` once so the data is warm; a cold first paint wastes ten seconds
- [ ] Browser at ~1440px wide, **zoom at 100%**
- [ ] Close other tabs — the tab strip is in shot
- [ ] Clear any active filter
- [ ] Have a second window ready on `localhost:8000/docs`
- [ ] Pick light or dark and stay there, except for the one deliberate toggle

**Recording on Windows:** `Win + G` opens Xbox Game Bar, which records the
active window with microphone audio and needs no install. OBS gives more
control if you already have it. Loom is fine and gives you a link.

**Audio:** one take, don't edit. A small stumble reads as honest; a
heavily cut video reads as rehearsed. Speak slightly slower than feels
natural.

---

## 0:00 — 0:15 · Open on the product, not on yourself

> "This is Tally — a credit-card dashboard for tracking spending and
> earning reward coins. Next.js and TypeScript on the front, FastAPI and
> PostgreSQL behind it. Everything you'll see is running against the real
> 10,000-row dataset."

**On screen:** the dashboard, already loaded. Don't narrate the layout —
they can see it.

---

## 0:15 — 1:00 · The table and the CSS (highest weight — spend the time)

> "The table is hand-built, no component library. It's generic over its
> row type — it takes a column configuration and knows nothing about
> money or coins."

**Scroll the table body.** Let the sticky header hold for a beat.

> "Sticky header, and the rows scroll under it."

**Click a column header to sort.**

> "Sorting runs across all 9,813 rows in Postgres, not just the page on
> screen — the top amount here is the real maximum, not the maximum of
> page one."

**Hover a row, then Tab to one and press Enter.**

> "Rows are keyboard-operable, not just clickable — Tab, Enter, and focus
> returns to the row when the dialog closes."

**In the detail modal:** press Escape.

> "The modal is hand-built too: focus trap, Escape to close, focus
> restored to where you were."

**Type `zzz` into search.**

> "Empty state."

**Clear it. Then drag the window narrow to ~360px.**

> "And it holds down to 360. Columns drop out in priority order — the
> category reappears under the merchant name so nothing is lost."

**Widen again.**

---

## 1:00 — 1:35 · 10k rows, and what's in the data

> "Filtering, sorting and pagination all happen in Postgres. The browser
> holds 25 rows, never 10,000."

**Click a donut slice.**

> "Clicking a slice filters the table — and it's two-way, so the charts
> reshape when you filter from anywhere else."

**Type in the search box while the category filter is still on.**

> "Filters combine. Search is debounced, so typing six characters sends
> one request, not six."

**Now the important part — say this even though nothing on screen shows it:**

> "The dataset isn't clean, and that turned out to be the interesting
> part. Timestamps arrive in five formats — ISO, epoch milliseconds,
> date-only, and DD/MM/YYYY. I worked out it was day-first rather than
> month-first because the first field reaches 31. Two hundred rows have
> no category, twenty have the amount as a string, and forty IDs are
> duplicated with completely different transactions behind them.
> 9,813 of 10,000 rows load; the other 187 are quarantined to a file with
> the reason recorded, not silently dropped."

---

## 1:35 — 2:15 · Rewards, and the failure path

**Go to Rewards.**

> "One coin per ₹100 on settled payments, capped at 50 per payment. The
> balance is in the header on every page."

**Click Redeem on any reward.**

> "Confirming shows what you're actually buying — value, the rate in
> rupees per hundred coins, validity, and the terms. Those are columns on
> the rewards table, not copy in the UI."

**Confirm it. Point at the header balance as it changes.**

> "The balance updates, and it's the server's figure, not one the client
> worked out."

**Now click Redeem on the travel credit — it is out of stock.**

> "This is the part the brief asks about. The balance deducts
> optimistically the moment you confirm — and if the server refuses, it
> rolls back before anything else happens."

**Let it fail. Point at the balance.**

> "That's a real 409 from the server, the balance is intact, and the
> dialog says so. There's no Try again button, because a withdrawn reward
> will fail identically every time — that's only offered for errors which
> could actually succeed on a retry."

If you want a more dramatic failure, stop the API in your terminal before
this step and redeem anything — you get a real connection failure and the
same rollback."

---

## 2:15 — 2:50 · Backend and database

**Switch to `localhost:8000/docs`.**

> "Nine endpoints. Routes, business logic and data access are in separate
> layers — routes never build SQL, and the business rules never mention
> HTTP status codes."

**Scroll to `POST /rewards/redeem` and open it.**

> "Redeeming rejects three ways: 404 if the reward doesn't exist, 409 if
> it's withdrawn, 422 if you can't afford it. 422 rather than 400 —
> the request is valid, it just can't be processed given the balance."

**If you have the terminal handy, or just say it:**

> "Coins are a generated column in Postgres, so the earning rule lives in
> the schema and the stored value can't drift from it. And the redeem
> takes a row lock before reading the balance — I tested two simultaneous
> requests for a reward the balance affords once, and got one 201 and one
> 422, with the balance never going negative."

---

## 2:50 — 3:00 · Be straight about what's unfinished

> "Two things I'd do next: there are no automated tests, and I'd revisit
> the 187 rejected rows — 148 of them are negative amounts that are
> probably refunds, and a surrogate primary key would let me keep the
> duplicate-ID rows too. Both are written up in ASSUMPTIONS.md. Thanks
> for watching."

The brief asks you to be straight about what's unfinished. Ending on it
deliberately reads as confidence, not apology — as long as you say what
you'd do about it.

---

## If you only have 90 seconds

Cut sections 2:15–2:50 and 1:35–2:15 down to one line each. Keep:

1. The table — sticky header, sort, keyboard, 360px
2. Chart click filtering the table
3. The data-quality findings
4. The failed redemption rolling back

Those four are the highest-scoring things you built.

---

## Things not to do

- **Don't read your README aloud.** They have it.
- **Don't tour the file tree.** Nobody has ever been convinced by a
  folder structure on video.
- **Don't apologise for what's missing** until the last ten seconds, and
  then only once, with what you'd do about it.
- **Don't demo anything you haven't just tested.** If a server is cold or
  a filter is stuck, you'll be debugging on camera.

---

## Note on the port

If the API is still on **8001** from development, either restart it on
8000 before recording, or accept that `/docs` will be at
`localhost:8001/docs` in the video. Reboot clears the stuck 8000 socket;
afterwards, delete the `NEXT_PUBLIC_API_URL` line from
`frontend/.env.local` so the default applies again.
