-- =============================================================
-- TALLY — SCHEMA
--
-- Run by `python -m scripts.seed`, which drops and recreates
-- everything before loading data/transactions.json.
--
-- Deliberately a real relational schema rather than a JSON blob in
-- a single column: every field the API filters, sorts or aggregates
-- on is its own typed, indexed column.
-- =============================================================

-- Trigram index support, for case-insensitive merchant substring search.
-- Without it, `merchant ILIKE '%swig%'` degrades to a sequential scan.
-- Available in a stock PostgreSQL install; the seed script degrades
-- gracefully and warns if the role lacks permission to create it.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

DROP TABLE IF EXISTS redemptions CASCADE;
DROP TABLE IF EXISTS transactions CASCADE;
DROP TABLE IF EXISTS rewards CASCADE;
DROP TABLE IF EXISTS users CASCADE;


-- -------------------------------------------------------------
-- users
--
-- One row for this exercise. Modelled properly anyway so that every
-- other table has a real owner and the queries below are the same
-- ones a multi-user system would run.
-- -------------------------------------------------------------
CREATE TABLE users (
    id          BIGINT      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email       TEXT        NOT NULL UNIQUE,
    display_name TEXT       NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);


-- -------------------------------------------------------------
-- transactions
--
-- Mirrors the seed file one row per record.
-- -------------------------------------------------------------
CREATE TABLE transactions (
    -- The provider's own reference ("TXN2025000000"). Natural key: it is
    -- unique, stable, and already how the record is identified upstream,
    -- so a surrogate id would add a column without adding meaning.
    id             TEXT        PRIMARY KEY,

    user_id        BIGINT      NOT NULL
                               REFERENCES users(id) ON DELETE CASCADE,

    -- TIMESTAMPTZ, not TIMESTAMP. The source is ISO 8601 with a `Z`, so
    -- the instant is unambiguous; storing it without a zone would throw
    -- that away and make every comparison depend on server locale.
    occurred_at    TIMESTAMPTZ NOT NULL,

    merchant       TEXT        NOT NULL,
    category       TEXT        NOT NULL,

    -- NUMERIC, never DOUBLE PRECISION. 912.62 has no exact binary
    -- floating-point representation; summing ten thousand such values
    -- as floats drifts. NUMERIC is base-10 and exact, which is the
    -- whole reason the analytics endpoints aggregate in the database.
    -- (12, 2) allows up to 9,999,999,999.99.
    amount         NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),

    currency       CHAR(3)     NOT NULL DEFAULT 'INR',

    -- CHECK rather than an ENUM type: adding a value to an enum needs a
    -- migration and cannot run inside some transaction contexts, while
    -- a CHECK is a one-line ALTER. The constraint still rejects anything
    -- unexpected at write time.
    status         TEXT        NOT NULL
                               CHECK (status IN ('SUCCESS', 'PENDING', 'FAILED')),

    payment_method TEXT        NOT NULL,

    -- Coins are derived, never supplied by the source data, so they are
    -- a GENERATED column rather than something the seed computes and
    -- writes. The earning rule then lives in exactly one place and the
    -- stored value cannot drift from it:
    --
    --   * only settled payments earn
    --   * 1 coin per 100 rupees, rounded down
    --   * capped at 50 per transaction (see ASSUMPTIONS.md)
    --
    -- STORED rather than VIRTUAL so it can be summed and indexed.
    coins_earned   INTEGER     NOT NULL
                               GENERATED ALWAYS AS (
                                   CASE
                                       WHEN status = 'SUCCESS'
                                       THEN LEAST(FLOOR(amount / 100)::INTEGER, 50)
                                       ELSE 0
                                   END
                               ) STORED,

    created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Default listing order, and the date-range filter. DESC matches the
-- order the API returns by default, so the index is read forwards.
CREATE INDEX idx_txn_user_occurred  ON transactions (user_id, occurred_at DESC);

-- Amount sort and the min/max range filter.
CREATE INDEX idx_txn_user_amount    ON transactions (user_id, amount);

-- Category filter, and the GROUP BY behind the category chart.
CREATE INDEX idx_txn_user_category  ON transactions (user_id, category);

-- Status filter. Low cardinality, but it pairs with the others in the
-- combined-filter case the brief asks for.
CREATE INDEX idx_txn_user_status    ON transactions (user_id, status);

-- Merchant substring search. A B-tree cannot serve `ILIKE '%foo%'`
-- because the pattern is unanchored; a trigram GIN index can.
CREATE INDEX idx_txn_merchant_trgm  ON transactions USING gin (merchant gin_trgm_ops);

-- Serves the monthly-trend GROUP BY.
--
-- `date_trunc(text, timestamptz)` is STABLE rather than IMMUTABLE — its
-- result depends on the session TimeZone — and Postgres rejects a STABLE
-- function in an index expression. Converting to a plain timestamp at a
-- fixed zone first makes the whole expression immutable.
--
-- The analytics query must group by this exact expression for the index
-- to be used.
CREATE INDEX idx_txn_month ON transactions (
    user_id,
    date_trunc('month', occurred_at AT TIME ZONE 'UTC')
);


-- -------------------------------------------------------------
-- rewards
--
-- The redemption catalogue.
-- -------------------------------------------------------------
CREATE TABLE rewards (
    id            TEXT        PRIMARY KEY,
    name          TEXT        NOT NULL,
    description   TEXT        NOT NULL,
    kind          TEXT        NOT NULL
                              CHECK (kind IN ('voucher', 'cashback', 'subscription')),

    -- A reward that costs nothing would let the balance be drained into
    -- an unlimited number of redemptions.
    cost_coins    INTEGER     NOT NULL CHECK (cost_coins > 0),

    value_rupees  NUMERIC(10, 2) NOT NULL CHECK (value_rupees >= 0),

    -- The conditions attached to the reward, shown at the point of
    -- confirming. Stored per reward rather than assembled in the UI: the
    -- terms are part of what is being offered, and a client should not be
    -- inventing them.
    terms         TEXT        NOT NULL DEFAULT '',

    -- How long the reward remains usable after redemption. NULL means it
    -- does not expire, which is different from expiring in zero days —
    -- hence nullable rather than a sentinel like 0 or -1.
    validity_days INTEGER     CHECK (validity_days IS NULL OR validity_days > 0),

    -- Withdrawn rewards stay in the table so historical redemptions keep
    -- a valid foreign key. The API returns 409 for these, not 404 — they
    -- exist, they are simply not redeemable.
    is_available  BOOLEAN     NOT NULL DEFAULT TRUE,

    sort_order    INTEGER     NOT NULL DEFAULT 0,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_rewards_order ON rewards (sort_order, cost_coins);


-- -------------------------------------------------------------
-- redemptions
--
-- The debit side of the ledger. The balance is derived from these plus
-- transactions.coins_earned rather than being stored as a mutable
-- counter — a stored balance can be updated wrongly and then has no
-- authority to be corrected against.
-- -------------------------------------------------------------
CREATE TABLE redemptions (
    id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id      BIGINT      NOT NULL REFERENCES users(id)   ON DELETE CASCADE,

    -- RESTRICT, not CASCADE: deleting a reward must not silently erase
    -- the record of someone having redeemed it.
    reward_id    TEXT        NOT NULL REFERENCES rewards(id) ON DELETE RESTRICT,

    -- Captured at redemption time rather than read from rewards.cost_coins
    -- on demand. If the catalogue price changes later, past redemptions
    -- must still show what was actually paid.
    coins_spent  INTEGER     NOT NULL CHECK (coins_spent > 0),

    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_redemptions_user ON redemptions (user_id, created_at DESC);
