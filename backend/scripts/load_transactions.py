"""Clean, validate and load the transaction dataset.

    python -m scripts.load_transactions --limit 1000
    python -m scripts.load_transactions --dry-run
    python -m scripts.load_transactions --source "C:/path/to/file.json"

The supplied dataset is not clean. Rather than coercing everything into
the database and hoping, this script normalises what can be normalised,
rejects what cannot, and writes every rejected row to a quarantine file so
nothing disappears silently.

`--dry-run` performs the whole clean-and-validate pass and prints the
report without touching the database. It needs no connection, so it is the
fastest way to see what the data looks like.

Every rule applied here is recorded in ASSUMPTIONS.md.
"""

from __future__ import annotations

import argparse
import asyncio
import datetime as dt
import json
import re
import sys
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Any

from sqlalchemy import func, insert, select, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.db.models import Transaction, User

# `app.core.config` is imported inside `load()`, not here. It requires a
# DATABASE_URL, and --dry-run is documented as needing no database — a
# module-level import would break that promise.

BACKEND_DIR = Path(__file__).resolve().parent.parent
REPO_ROOT = BACKEND_DIR.parent

# The dataset ships in the repository, so a fresh clone can run this with
# no arguments. --source overrides it for a file kept elsewhere.
DEFAULT_SOURCE = REPO_ROOT / "data" / "transactions.json"
QUARANTINE_PATH = REPO_ROOT / "data" / "rejected_transactions.json"

BATCH_SIZE = 1_000

# --- Cleaning rules ---------------------------------------------------

# Rows with no usable category are labelled rather than dropped: the
# spending is real even when its classification is missing, and discarding
# 200 transactions would understate every total on the dashboard.
UNCATEGORISED = "Uncategorised"

VALID_STATUSES = {"SUCCESS", "PENDING", "FAILED"}

# A consumer credit-card payment above 10 lakh is not plausible. The one
# row at 999,999,999.00 is a placeholder, not a purchase, and leaving it in
# would dominate every chart and skew the average by two orders of
# magnitude.
MAX_PLAUSIBLE_AMOUNT = Decimal("1000000")

ISO_Z = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$")
ISO_OFFSET = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$")
DATE_ONLY = re.compile(r"^\d{4}-\d{2}-\d{2}$")
SLASH = re.compile(r"^\d{2}/\d{2}/\d{4} \d{2}:\d{2}:\d{2}$")


class RowError(Exception):
    """A row that cannot be repaired.

    Carries two strings: `kind` groups the row in the summary, `detail`
    records what was actually wrong with it in the quarantine file. Keeping
    them apart stops per-row specifics (a duplicate's position, an
    offending value) from fragmenting the summary into one line each.
    """

    def __init__(self, kind: str, detail: str | None = None) -> None:
        self.kind = kind
        self.detail = detail or kind
        super().__init__(self.detail)


@dataclass
class Report:
    total: int = 0
    accepted: int = 0
    rejected: int = 0
    repairs: Counter = field(default_factory=Counter)
    rejections: Counter = field(default_factory=Counter)
    rejected_rows: list[dict] = field(default_factory=list)


# ----------------------------------------------------------------------
# Field-level cleaning
# ----------------------------------------------------------------------


def parse_timestamp(raw: Any, report: Report) -> dt.datetime:
    """Normalises five different timestamp shapes to an aware UTC datetime.

    The dataset mixes ISO-with-Z, ISO-with-offset, date-only, DD/MM/YYYY
    with a time, and epoch milliseconds as an integer.
    """
    # Epoch milliseconds. Verified by decoding the min and max, which land
    # in 2025-2026 as milliseconds and in 1970 as seconds.
    if isinstance(raw, (int, float)) and not isinstance(raw, bool):
        report.repairs["timestamp: epoch ms -> datetime"] += 1
        try:
            return dt.datetime.fromtimestamp(raw / 1000, dt.timezone.utc)
        except (OverflowError, OSError, ValueError) as exc:
            raise RowError("timestamp: uninterpretable epoch", f"epoch {raw!r}") from exc

    if not isinstance(raw, str):
        raise RowError(
            "timestamp: unsupported type", f"type {type(raw).__name__}"
        )

    value = raw.strip()

    if ISO_Z.match(value):
        return dt.datetime.fromisoformat(value.replace("Z", "+00:00"))

    if ISO_OFFSET.match(value):
        # A real offset, so the instant is unambiguous. Converted to UTC so
        # every stored value shares one reference frame.
        report.repairs["timestamp: offset -> UTC"] += 1
        return dt.datetime.fromisoformat(value).astimezone(dt.timezone.utc)

    if DATE_ONLY.match(value):
        # No time component. Midnight UTC is the only defensible choice —
        # inventing a time would fabricate precision the source lacks.
        report.repairs["timestamp: date-only -> midnight UTC"] += 1
        return dt.datetime.fromisoformat(value).replace(tzinfo=dt.timezone.utc)

    if SLASH.match(value):
        # DD/MM/YYYY, not MM/DD. Determined from the data: the first field
        # reaches 31, so it can only be the day.
        report.repairs["timestamp: DD/MM/YYYY -> UTC"] += 1
        try:
            naive = dt.datetime.strptime(value, "%d/%m/%Y %H:%M:%S")
        except ValueError as exc:
            raise RowError("timestamp: bad DD/MM/YYYY", value) from exc
        # No zone given. Assuming UTC is consistent with the rest of the
        # feed; assuming server-local would make the result depend on where
        # the loader happens to run.
        return naive.replace(tzinfo=dt.timezone.utc)

    raise RowError("timestamp: unrecognised format", value)


def parse_amount(raw: Any, report: Report) -> Decimal:
    if isinstance(raw, str):
        # 20 rows carry the amount as a string. Recoverable.
        report.repairs["amount: string -> Decimal"] += 1
        try:
            value = Decimal(raw.strip())
        except InvalidOperation as exc:
            raise RowError("amount: not numeric", repr(raw)) from exc
    elif isinstance(raw, bool) or raw is None:
        raise RowError("amount: not numeric", repr(raw))
    elif isinstance(raw, (int, float)):
        # str() first: Decimal(float) would inherit the float's binary
        # rounding error, which is exactly what NUMERIC exists to avoid.
        value = Decimal(str(raw))
    else:
        raise RowError("amount: unsupported type", type(raw).__name__)

    if value < 0:
        # 148 rows. There is no REFUND or REVERSAL status in this dataset to
        # corroborate a refund reading, and a spend dashboard showing
        # negative spend is misleading. Quarantined rather than guessed at.
        raise RowError("amount: negative")

    if value == 0:
        raise RowError("amount: zero")

    if value > MAX_PLAUSIBLE_AMOUNT:
        raise RowError("amount: implausible", str(value))

    return value.quantize(Decimal("0.01"))


def parse_status(raw: Any, report: Report) -> str:
    if not isinstance(raw, str) or not raw.strip():
        raise RowError("status: missing")

    value = raw.strip().upper()
    if value != raw.strip():
        # 25 rows arrive as lowercase "success".
        report.repairs["status: case normalised"] += 1

    if value not in VALID_STATUSES:
        raise RowError("status: unknown value", repr(raw))

    return value


def parse_category(raw: Any, report: Report) -> str:
    if raw is None or not str(raw).strip():
        report.repairs["category: missing -> Uncategorised"] += 1
        return UNCATEGORISED
    return str(raw).strip()


def parse_text(raw: Any, field_name: str, default: str | None = None) -> str:
    if raw is None or not str(raw).strip():
        if default is not None:
            return default
        raise RowError(f"{field_name}: missing")
    return str(raw).strip()


def clean_row(record: dict, user_id: int, report: Report) -> dict:
    if not isinstance(record, dict):
        raise RowError("row: not an object")

    raw_id = record.get("id")
    if not isinstance(raw_id, str) or not raw_id.strip():
        raise RowError("id: missing")

    return {
        "id": raw_id.strip(),
        "user_id": user_id,
        "occurred_at": parse_timestamp(record.get("timestamp"), report),
        "merchant": parse_text(record.get("merchant"), "merchant"),
        "category": parse_category(record.get("category"), report),
        "amount": parse_amount(record.get("amount"), report),
        "currency": parse_text(record.get("currency"), "currency", "INR").upper(),
        "status": parse_status(record.get("status"), report),
        "payment_method": parse_text(
            record.get("payment_method"), "payment_method", "Unknown"
        ),
        # coins_earned is omitted deliberately: it is a GENERATED column and
        # Postgres rejects any attempt to write it.
    }


def clean(records: list, user_id: int, limit: int | None) -> tuple[list[dict], Report]:
    report = Report(total=len(records))
    cleaned: list[dict] = []
    seen_ids: dict[str, int] = {}

    for index, record in enumerate(records):
        if limit is not None and len(cleaned) >= limit:
            break

        try:
            row = clean_row(record, user_id, report)

            # 40 ids appear twice with genuinely different merchants,
            # amounts and dates, so this is not a duplicated row — it is an
            # id collision. The id is the primary key, so only one can be
            # kept. First occurrence wins, which makes the outcome depend on
            # file order rather than on anything arbitrary, and the loser is
            # quarantined with its position recorded.
            if row["id"] in seen_ids:
                raise RowError(
                    "id: duplicate", f"collides with row {seen_ids[row['id']]}"
                )

            seen_ids[row["id"]] = index
            cleaned.append(row)
            report.accepted += 1

        except RowError as exc:
            report.rejected += 1
            report.rejections[exc.kind] += 1
            report.rejected_rows.append(
                {
                    "index": index,
                    "reason": exc.kind,
                    "detail": exc.detail,
                    "row": record,
                }
            )

    return cleaned, report


# ----------------------------------------------------------------------
# Reporting
# ----------------------------------------------------------------------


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


def log(message: str = "") -> None:
    print(message, flush=True)


def print_report(report: Report, cleaned: list[dict]) -> None:
    log()
    log("Data quality")
    log("=" * 64)
    log(f"  read       {report.total:,}")
    log(f"  accepted   {report.accepted:,}")
    log(f"  rejected   {report.rejected:,}")

    if report.repairs:
        log()
        log("  Repaired in place")
        for reason, count in report.repairs.most_common():
            log(f"    {count:>6,}  {reason}")

    if report.rejections:
        log()
        log("  Rejected")
        for reason, count in report.rejections.most_common():
            log(f"    {count:>6,}  {reason}")

    if not cleaned:
        return

    amounts = [row["amount"] for row in cleaned]
    dates = [row["occurred_at"] for row in cleaned]
    categories = Counter(row["category"] for row in cleaned)
    statuses = Counter(row["status"] for row in cleaned)
    methods = Counter(row["payment_method"] for row in cleaned)

    log()
    log("Accepted data")
    log("=" * 64)
    log(f"  date range   {min(dates):%Y-%m-%d} to {max(dates):%Y-%m-%d}")
    log(f"  amount range Rs {min(amounts):,} to Rs {max(amounts):,}")
    log(f"  total value  Rs {sum(amounts):,}")
    log()
    log(f"  statuses     {dict(statuses)}")
    log(f"  methods      {dict(methods)}")
    log(f"  categories   {len(categories)}")
    for name, count in categories.most_common():
        log(f"                 {count:>6,}  {name}")


def write_quarantine(report: Report) -> None:
    if not report.rejected_rows:
        return
    QUARANTINE_PATH.parent.mkdir(parents=True, exist_ok=True)
    QUARANTINE_PATH.write_text(
        json.dumps(report.rejected_rows, indent=2, default=str), encoding="utf-8"
    )
    log()
    log(f"  {len(report.rejected_rows):,} rejected rows written to")
    log(f"    {QUARANTINE_PATH}")


# ----------------------------------------------------------------------
# Loading
# ----------------------------------------------------------------------


async def load(rows: list[dict], truncate: bool) -> None:
    from app.core.config import settings

    engine = create_async_engine(settings.async_database_url)
    factory = async_sessionmaker(engine, expire_on_commit=False)

    try:
        async with factory() as session:
            user = await session.scalar(
                select(User).where(User.email == settings.demo_user_email)
            )
            if user is None:
                log("✗ Demo user not found. Run `python -m scripts.seed` first —")
                log("  it creates the schema, the user and the reward catalogue.")
                sys.exit(1)

            # Re-point every row at the user this database actually has.
            for row in rows:
                row["user_id"] = user.id

            if truncate:
                await session.execute(text("TRUNCATE TABLE transactions CASCADE"))
                log("• Cleared existing transactions")

            for start in range(0, len(rows), BATCH_SIZE):
                batch = rows[start : start + BATCH_SIZE]
                await session.execute(insert(Transaction), batch)
                log(f"  … {min(start + BATCH_SIZE, len(rows)):,}/{len(rows):,}")

            await session.commit()

            stored, coins = (
                await session.execute(
                    select(func.count(), func.sum(Transaction.coins_earned))
                )
            ).one()

            log()
            log(f"✓ Stored {stored:,} transactions")
            log(f"✓ Coins earned (computed by the database): {int(coins or 0):,}")

    except SQLAlchemyError as exc:
        log(f"✗ Database error: {exc}")
        log("  Check DATABASE_URL in backend/.env and that PostgreSQL is running.")
        sys.exit(1)
    finally:
        await engine.dispose()


async def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, default=DEFAULT_SOURCE)
    parser.add_argument(
        "--limit", type=int, default=None, help="Load at most N accepted rows."
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Clean and report only. No database connection is made.",
    )
    parser.add_argument(
        "--append",
        action="store_true",
        help="Keep existing rows. Default replaces them.",
    )
    args = parser.parse_args()

    log()
    log("Tally — transaction loader")
    log("=" * 64)

    if not args.source.exists():
        log(f"✗ Source not found: {args.source}")
        sys.exit(1)

    records = json.loads(args.source.read_text(encoding="utf-8"))
    if isinstance(records, dict):
        for key in ("transactions", "data", "items", "results"):
            if isinstance(records.get(key), list):
                records = records[key]
                break

    log(f"• Source  {args.source}")
    log(f"• Records {len(records):,}")
    if args.limit:
        log(f"• Limit   {args.limit:,}")

    # Placeholder id; replaced with the real one at load time.
    cleaned, report = clean(records, user_id=0, limit=args.limit)

    print_report(report, cleaned)
    write_quarantine(report)

    if args.dry_run:
        log()
        log("Dry run — nothing was written to the database.")
        return

    log()
    await load(cleaned, truncate=not args.append)
    log()
    log("Next: uvicorn app.main:app --reload  ->  http://localhost:8000/docs")
    log()


if __name__ == "__main__":
    asyncio.run(main())
