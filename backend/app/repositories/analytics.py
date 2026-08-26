"""Aggregation queries for the spend analytics endpoints.

Every total here is computed by Postgres over NUMERIC, so the arithmetic
is exact and covers the whole filtered set rather than a page. Doing the
same sums in JavaScript would be both wrong (binary floats) and partial
(only the rows the browser holds).

The filter clauses are the same ones the transaction list uses, which is
what makes the charts and the table agree by construction.
"""

from __future__ import annotations

from decimal import Decimal

from sqlalchemy import and_, cast, func, select
from sqlalchemy.dialects.postgresql import TIMESTAMP
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Transaction
from app.repositories.transactions import build_filter_clauses
from app.schemas.transaction import TransactionFilters

# Only settled payments count as spend. A pending payment has not been
# charged and a failed one never will be, so including either would
# overstate every figure on the dashboard.
SETTLED = Transaction.status == "SUCCESS"


def _month_expr():
    """Truncates to month in UTC.

    Written to match `idx_txn_month` exactly. `date_trunc` on a timestamptz
    is STABLE — its answer depends on the session TimeZone — so both the
    index and this query pin the zone by casting to a plain timestamp
    first. If the two expressions ever diverge, the index stops being used.
    """
    return func.date_trunc(
        "month", cast(Transaction.occurred_at, TIMESTAMP(timezone=False))
    )


async def spend_by_category(
    session: AsyncSession, *, user_id: int, filters: TransactionFilters
) -> list[dict]:
    clauses = [*build_filter_clauses(user_id, filters), SETTLED]

    rows = (
        await session.execute(
            select(
                Transaction.category,
                func.sum(Transaction.amount).label("total"),
                func.count().label("count"),
            )
            .where(and_(*clauses))
            .group_by(Transaction.category)
            .order_by(func.sum(Transaction.amount).desc())
        )
    ).all()

    grand_total = sum((row.total for row in rows), Decimal("0"))

    return [
        {
            "category": row.category,
            "total": row.total,
            "transaction_count": int(row.count),
            # Computed in Python because it is a presentation ratio, not
            # money. Float is fine here; the underlying totals stay Decimal.
            "share": float(row.total / grand_total) if grand_total else 0.0,
        }
        for row in rows
    ]


async def spend_by_month(
    session: AsyncSession, *, user_id: int, filters: TransactionFilters
) -> list[dict]:
    clauses = [*build_filter_clauses(user_id, filters), SETTLED]
    month = _month_expr()

    rows = (
        await session.execute(
            select(
                month.label("month"),
                func.sum(Transaction.amount).label("total"),
                func.count().label("count"),
            )
            .where(and_(*clauses))
            .group_by(month)
            .order_by(month)
        )
    ).all()

    return [
        {
            "month": row.month.strftime("%Y-%m"),
            "total": row.total,
            "transaction_count": int(row.count),
        }
        for row in rows
    ]


async def spend_summary(
    session: AsyncSession, *, user_id: int, filters: TransactionFilters
) -> dict:
    """The four headline figures, in one query.

    `FILTER (WHERE ...)` is a Postgres aggregate filter: it computes the
    settled-only totals and the all-status count in a single pass, rather
    than issuing separate queries and scanning the table twice.
    """
    clauses = build_filter_clauses(user_id, filters)

    row = (
        await session.execute(
            select(
                func.coalesce(
                    func.sum(Transaction.amount).filter(SETTLED), Decimal("0")
                ).label("total_spent"),
                func.count().label("transaction_count"),
                func.count().filter(SETTLED).label("settled_count"),
                func.coalesce(func.sum(Transaction.coins_earned), 0).label("coins"),
                func.min(Transaction.occurred_at).label("earliest"),
                func.max(Transaction.occurred_at).label("latest"),
            ).where(and_(*clauses))
        )
    ).one()

    settled = int(row.settled_count or 0)
    total = row.total_spent or Decimal("0")

    return {
        "total_spent": total,
        "transaction_count": int(row.transaction_count or 0),
        "settled_count": settled,
        # Guarded: an empty result would otherwise divide by zero. Quantised
        # to two places so the response is a clean rupee figure.
        "average_transaction": (
            (total / settled).quantize(Decimal("0.01"))
            if settled
            else Decimal("0.00")
        ),
        "coins_earned": int(row.coins or 0),
        "earliest": row.earliest,
        "latest": row.latest,
    }
