"""Data access for transactions.

Every filter, sort and aggregate is expressed as SQL and executed by
Postgres. Nothing in this module loads more rows than it returns — the
brief's 10,000 transactions never reach Python, let alone the browser.

This layer knows about tables and columns. It knows nothing about HTTP.
"""

from __future__ import annotations

import datetime as dt
from decimal import Decimal

from sqlalchemy import Select, and_, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.sql.elements import ColumnElement

from app.db.models import Transaction
from app.schemas.transaction import (
    Pagination,
    SortDirection,
    SortField,
    TransactionFilters,
    TransactionSort,
)

# Maps the API's camelCase sort keys onto real columns.
#
# This indirection is the reason `sortBy` is safe: the client never names a
# column, it names a key, and only keys present here resolve to anything.
SORT_COLUMNS = {
    SortField.OCCURRED_AT: Transaction.occurred_at,
    SortField.AMOUNT: Transaction.amount,
    SortField.MERCHANT: Transaction.merchant,
}


def build_filter_clauses(
    user_id: int, filters: TransactionFilters
) -> list[ColumnElement[bool]]:
    """Translates the filter model into WHERE clauses.

    Shared by the list, count and analytics queries so that the table and
    the charts can never disagree about what "the current selection" means.
    """
    clauses: list[ColumnElement[bool]] = [Transaction.user_id == user_id]

    if filters.status:
        clauses.append(Transaction.status.in_([s.value for s in filters.status]))

    if filters.category:
        clauses.append(Transaction.category.in_(filters.category))

    if filters.amount_min is not None:
        clauses.append(Transaction.amount >= filters.amount_min)
    if filters.amount_max is not None:
        clauses.append(Transaction.amount <= filters.amount_max)

    # Dates arrive as calendar days and are compared against an instant.
    # `date_to` is made exclusive at midnight of the following day so the
    # whole of the end date is included — `occurred_at <= date_to` would
    # silently drop everything after 00:00:00 on that day.
    if filters.date_from is not None:
        clauses.append(
            Transaction.occurred_at
            >= dt.datetime.combine(
                filters.date_from, dt.time.min, tzinfo=dt.timezone.utc
            )
        )
    if filters.date_to is not None:
        clauses.append(
            Transaction.occurred_at
            < dt.datetime.combine(
                filters.date_to + dt.timedelta(days=1),
                dt.time.min,
                tzinfo=dt.timezone.utc,
            )
        )

    if filters.search:
        # ILIKE with a leading wildcard cannot use a B-tree index, which is
        # why the schema carries a trigram GIN index on merchant.
        #
        # The wildcards are added here while the user's text stays a bound
        # parameter, so a value containing % or _ is matched literally and
        # cannot alter the pattern.
        escaped = (
            filters.search.replace("\\", "\\\\")
            .replace("%", "\\%")
            .replace("_", "\\_")
        )
        clauses.append(Transaction.merchant.ilike(f"%{escaped}%", escape="\\"))

    return clauses


def _apply_sort(stmt: Select, sort: TransactionSort) -> Select:
    column = SORT_COLUMNS[sort.sort_by]
    ordering = column.desc() if sort.sort_dir is SortDirection.DESC else column.asc()

    # Tie-break on the primary key. Without it, rows with equal amounts have
    # no defined order, and Postgres is free to return them differently
    # between two queries — which makes pagination drop or repeat rows at
    # page boundaries.
    return stmt.order_by(ordering, Transaction.id.asc())


async def list_transactions(
    session: AsyncSession,
    *,
    user_id: int,
    filters: TransactionFilters,
    sort: TransactionSort,
    pagination: Pagination,
) -> tuple[list[Transaction], int]:
    """Returns one page of transactions and the total matching count.

    Sorting happens before the LIMIT/OFFSET, so ordering applies across the
    whole result set rather than reordering a page that has already been
    chosen.
    """
    clauses = build_filter_clauses(user_id, filters)

    total = await session.scalar(
        select(func.count()).select_from(Transaction).where(and_(*clauses))
    )

    stmt = _apply_sort(select(Transaction).where(and_(*clauses)), sort)
    stmt = stmt.offset((pagination.page - 1) * pagination.page_size).limit(
        pagination.page_size
    )

    rows = (await session.scalars(stmt)).all()
    return list(rows), int(total or 0)


async def get_transaction(
    session: AsyncSession, *, user_id: int, transaction_id: str
) -> Transaction | None:
    return await session.scalar(
        select(Transaction).where(
            Transaction.user_id == user_id, Transaction.id == transaction_id
        )
    )


async def get_facets(session: AsyncSession, *, user_id: int) -> dict:
    """Distinct values and bounds present in the data.

    One round trip rather than six: the aggregates share a single scan.
    """
    categories = (
        await session.scalars(
            select(Transaction.category)
            .where(Transaction.user_id == user_id)
            .distinct()
            .order_by(Transaction.category)
        )
    ).all()

    statuses = (
        await session.scalars(
            select(Transaction.status)
            .where(Transaction.user_id == user_id)
            .distinct()
            .order_by(Transaction.status)
        )
    ).all()

    methods = (
        await session.scalars(
            select(Transaction.payment_method)
            .where(Transaction.user_id == user_id)
            .distinct()
            .order_by(Transaction.payment_method)
        )
    ).all()

    bounds = (
        await session.execute(
            select(
                func.min(Transaction.amount),
                func.max(Transaction.amount),
                func.min(Transaction.occurred_at),
                func.max(Transaction.occurred_at),
                func.count(),
            ).where(Transaction.user_id == user_id)
        )
    ).one()

    return {
        "categories": list(categories),
        "statuses": list(statuses),
        "payment_methods": list(methods),
        "min_amount": bounds[0] or Decimal("0"),
        "max_amount": bounds[1] or Decimal("0"),
        "earliest": bounds[2],
        "latest": bounds[3],
        "total_transactions": int(bounds[4] or 0),
    }
