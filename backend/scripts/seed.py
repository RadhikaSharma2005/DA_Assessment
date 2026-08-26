"""Create the schema and load the seed data.

    python -m scripts.seed

Idempotent: it drops and recreates every table, so running it twice leaves
the same state as running it once. It also creates the target database if
it does not exist.

The script reports the distinct categories, statuses and payment methods it
found. Those values are not hardcoded anywhere in the backend — the filter
options come from `/transactions/facets`, which reads them back out of the
database — so this output is how you confirm the data matches expectations.
"""

from __future__ import annotations

import asyncio
import datetime as dt
import json
import sys
from decimal import Decimal
from pathlib import Path
from typing import Any

from sqlalchemy import func, insert, select, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import create_async_engine

from app.core.config import settings
from app.db.models import Reward, Transaction, User
from scripts.load_transactions import clean, write_quarantine

BACKEND_DIR = Path(__file__).resolve().parent.parent
REPO_ROOT = BACKEND_DIR.parent
SCHEMA_PATH = BACKEND_DIR / "db" / "schema.sql"
DATA_PATH = REPO_ROOT / "data" / "transactions.json"

# asyncpg sends the whole batch in one round trip; 1,000 keeps the
# statement well under any parameter limit while still being one trip per
# 8,000 values.
BATCH_SIZE = 1_000

DEMO_USER_NAME = "Demo User"


# ---------------------------------------------------------------------
# The reward catalogue.
#
# Mirrors frontend/src/lib/rewards.ts. Once this is seeded the API is the
# authority and that file goes away — it exists only so the frontend could
# be built before the backend.
# ---------------------------------------------------------------------
REWARDS: list[dict[str, Any]] = [
    {
        "id": "rw_coffee_100",
        "name": "₹100 café credit",
        "description": "Redeemable at Blue Tokai and Third Wave.",
        "kind": "voucher",
        "cost_coins": 400,
        "value_rupees": Decimal("100.00"),
        "terms": (
            "Redeemable in store at any Blue Tokai or Third Wave outlet in India. One voucher per bill. Cannot be combined with other offers or exchanged for cash."
        ),
        "validity_days": 90,
        "is_available": True,
        "sort_order": 1,
    },
    {
        "id": "rw_food_250",
        "name": "₹250 food voucher",
        "description": "Works on Swiggy and Zomato orders.",
        "kind": "voucher",
        "cost_coins": 950,
        "value_rupees": Decimal("250.00"),
        "terms": (
            "Applies to orders above ₹400 on Swiggy or Zomato. Delivery charges and taxes are not covered. One voucher per order."
        ),
        "validity_days": 60,
        "is_available": True,
        "sort_order": 2,
    },
    {
        "id": "rw_stream_month",
        "name": "One month of streaming",
        "description": "Netflix or Spotify, your pick at checkout.",
        "kind": "subscription",
        "cost_coins": 1_800,
        "value_rupees": Decimal("499.00"),
        "terms": (
            "Choose Netflix or Spotify when you claim. New and existing subscriptions both qualify; the credit applies to your next billing cycle."
        ),
        "validity_days": 30,
        "is_available": True,
        "sort_order": 3,
    },
    {
        "id": "rw_cashback_500",
        "name": "₹500 statement cashback",
        "description": "Credited against your next card statement.",
        "kind": "cashback",
        "cost_coins": 3_500,
        "value_rupees": Decimal("500.00"),
        "terms": (
            "Credited against your next statement within two billing cycles. Applies to the card the coins were earned on and cannot be paid out to a bank account."
        ),
        "validity_days": None,
        "is_available": True,
        "sort_order": 4,
    },
    {
        "id": "rw_shopping_1000",
        "name": "₹1,000 shopping voucher",
        "description": "Amazon, Flipkart or Myntra.",
        "kind": "voucher",
        "cost_coins": 6_800,
        "value_rupees": Decimal("1000.00"),
        "terms": (
            "Valid on Amazon, Flipkart and Myntra. Excludes gift cards, gold and mobile recharges. The full value must be used in a single order."
        ),
        "validity_days": 180,
        "is_available": True,
        "sort_order": 5,
    },
    {
        "id": "rw_travel_2000",
        "name": "₹2,000 travel credit",
        "description": "Flights and hotels. Currently out of stock.",
        "kind": "voucher",
        "cost_coins": 13_000,
        "value_rupees": Decimal("2000.00"),
        # Deliberately withdrawn, so the 409 REWARD_UNAVAILABLE path has a
        # real reward to point at.
        "terms": (
            "Valid on flights and hotels booked through partner sites. Blackout dates apply around public holidays. Non-transferable."
        ),
        "validity_days": 365,
        "is_available": False,
        "sort_order": 6,
    },
]


def _use_utf8_stdout() -> None:
    """Force UTF-8 output.

    The Windows console defaults to cp1252, which cannot encode the check
    marks and the rupee sign this script prints — `print()` raises
    UnicodeEncodeError and kills the run partway through. Reconfiguring the
    stream is a no-op everywhere that already uses UTF-8.
    """
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8")  # type: ignore[union-attr]
        except (AttributeError, OSError):
            # Redirected to something that cannot be reconfigured. Output
            # may lose a glyph, but the run must not die over a tick mark.
            pass


_use_utf8_stdout()


def log(message: str) -> None:
    print(message, flush=True)



def load_records() -> list[dict[str, Any]]:
    if not DATA_PATH.exists():
        log(f"✗ Dataset not found at {DATA_PATH}")
        log("  Place transactions.json in the repository's data/ folder.")
        sys.exit(1)

    with DATA_PATH.open(encoding="utf-8") as handle:
        payload = json.load(handle)

    # Accept either a bare array or an object wrapping one, since export
    # formats differ.
    if isinstance(payload, dict):
        for key in ("transactions", "data", "items", "results"):
            if isinstance(payload.get(key), list):
                payload = payload[key]
                break

    if not isinstance(payload, list):
        log("✗ Expected a JSON array of transactions.")
        sys.exit(1)

    return payload



async def ensure_database_exists() -> None:
    """Creates the target database if it is missing.

    Connects to the `postgres` maintenance database to do it, because you
    cannot create a database from inside itself. AUTOCOMMIT is required —
    CREATE DATABASE cannot run inside a transaction block.
    """
    url = settings.async_database_url
    base, _, db_name = url.rpartition("/")
    # Strip any query string from the database name.
    db_name = db_name.split("?")[0]

    admin_engine = create_async_engine(
        f"{base}/postgres", isolation_level="AUTOCOMMIT"
    )

    try:
        async with admin_engine.connect() as conn:
            exists = await conn.scalar(
                text("SELECT 1 FROM pg_database WHERE datname = :name"),
                {"name": db_name},
            )
            if exists:
                log(f"• Database {db_name!r} already exists")
            else:
                # Identifier, not a value, so it cannot be a bind parameter.
                # db_name comes from our own DATABASE_URL, not user input.
                await conn.execute(text(f'CREATE DATABASE "{db_name}"'))
                log(f"✓ Created database {db_name!r}")
    except SQLAlchemyError as exc:
        log(f"✗ Could not reach PostgreSQL: {exc}")
        log("  Check DATABASE_URL in backend/.env, and that the server is up.")
        sys.exit(1)
    finally:
        await admin_engine.dispose()


async def run_script(engine, sql: str) -> None:
    """Executes a multi-statement SQL script.

    Not `conn.execute(text(sql))`. asyncpg prepares every statement it is
    handed, and a prepared statement can hold exactly one command, so a
    fifteen-statement schema file fails with:

        cannot insert multiple commands into a prepared statement

    Reaching through to the raw asyncpg connection and calling its own
    `execute()` uses the simple query protocol, which does accept a whole
    script. AUTOCOMMIT keeps SQLAlchemy from opening a transaction it has
    no visibility into.
    """
    autocommit_engine = engine.execution_options(isolation_level="AUTOCOMMIT")

    async def execute(script: str) -> None:
        async with autocommit_engine.connect() as conn:
            raw = await conn.get_raw_connection()
            await raw.driver_connection.execute(script)

    try:
        await execute(sql)
    except Exception as exc:  # noqa: BLE001 - re-raised unless it is pg_trgm
        if "pg_trgm" not in str(exc):
            raise
        # Creating an extension requires superuser. Retry without it:
        # merchant search still works, it just falls back to a sequential
        # scan instead of using a trigram index.
        log("! pg_trgm unavailable - merchant search will not use a")
        log("  trigram index. Grant superuser on the role to enable it.")
        stripped = "\n".join(
            line
            for line in sql.splitlines()
            if "pg_trgm" not in line and "gin_trgm_ops" not in line
        )
        await execute(stripped)


async def main() -> None:
    log("")
    log("Tally — database seed")
    log("=" * 60)

    records = load_records()
    log(f"• Read {len(records):,} records from {DATA_PATH.name}")

    await ensure_database_exists()

    engine = create_async_engine(settings.async_database_url)

    try:
        # --- Schema ---------------------------------------------------
        schema_sql = SCHEMA_PATH.read_text(encoding="utf-8")

        await run_script(engine, schema_sql)

        log(f"✓ Applied schema from db/{SCHEMA_PATH.name}")

        # --- Data -----------------------------------------------------
        from sqlalchemy.ext.asyncio import async_sessionmaker

        factory = async_sessionmaker(engine, expire_on_commit=False)

        async with factory() as session:
            user = User(
                email=settings.demo_user_email, display_name=DEMO_USER_NAME
            )
            session.add(user)
            await session.flush()
            log(f"✓ Created user {user.email}")

            await session.execute(insert(Reward), REWARDS)
            log(f"✓ Inserted {len(REWARDS)} rewards")

            # Cleaning is delegated to load_transactions rather than
            # duplicated here. The dataset is dirty — five timestamp
            # formats, string amounts, missing categories — and two
            # implementations of the same rules would inevitably drift.
            # This module owns schema and catalogue; that one owns data.
            rows, report = clean(records, user_id=user.id, limit=None)

            log(
                f"• Cleaned {report.total:,} records: "
                f"{report.accepted:,} accepted, {report.rejected:,} rejected"
            )
            for reason, count in report.rejections.most_common():
                log(f"    {count:>6,} rejected — {reason}")
            write_quarantine(report)

            for start in range(0, len(rows), BATCH_SIZE):
                batch = rows[start : start + BATCH_SIZE]
                await session.execute(insert(Transaction), batch)
                log(
                    f"  … {min(start + BATCH_SIZE, len(rows)):,}/{len(rows):,}",
                )

            await session.commit()
            log(f"✓ Inserted {len(rows):,} transactions")

            # --- What the data actually contains ----------------------
            #
            # Printed rather than assumed. Nothing in the backend hardcodes
            # these values, so this is the record of what was loaded.
            summary = (
                await session.execute(
                    select(
                        func.count(),
                        func.min(Transaction.occurred_at),
                        func.max(Transaction.occurred_at),
                        func.min(Transaction.amount),
                        func.max(Transaction.amount),
                        func.sum(Transaction.amount),
                        func.sum(Transaction.coins_earned),
                    )
                )
            ).one()

            categories = (
                await session.scalars(
                    select(Transaction.category).distinct().order_by(Transaction.category)
                )
            ).all()
            statuses = (
                await session.scalars(
                    select(Transaction.status).distinct().order_by(Transaction.status)
                )
            ).all()
            methods = (
                await session.scalars(
                    select(Transaction.payment_method)
                    .distinct()
                    .order_by(Transaction.payment_method)
                )
            ).all()
            currencies = (
                await session.scalars(select(Transaction.currency).distinct())
            ).all()

            log("")
            log("Loaded data")
            log("-" * 60)
            log(f"  transactions   {summary[0]:,}")
            log(f"  date range     {summary[1]:%Y-%m-%d} → {summary[2]:%Y-%m-%d}")
            log(f"  amount range   ₹{summary[3]:,} → ₹{summary[4]:,}")
            log(f"  total value    ₹{summary[5]:,}")
            log(f"  coins earned   {summary[6]:,}")
            log(f"  currencies     {', '.join(currencies)}")
            log(f"  statuses       {', '.join(statuses)}")
            log(f"  methods        {', '.join(methods)}")
            log(f"  categories     {len(categories)}")
            for category in categories:
                log(f"                 · {category}")
            log("")
            log("Next: uvicorn app.main:app --reload   →  http://localhost:8000/docs")
            log("")

    finally:
        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(main())
