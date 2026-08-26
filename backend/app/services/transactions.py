"""Transaction and analytics business logic."""

from __future__ import annotations

import math

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import TransactionNotFoundError
from app.repositories import analytics as analytics_repo
from app.repositories import transactions as txn_repo
from app.schemas.common import PageMeta
from app.schemas.transaction import Pagination, TransactionFilters, TransactionSort


async def list_page(
    session: AsyncSession,
    *,
    user_id: int,
    filters: TransactionFilters,
    sort: TransactionSort,
    pagination: Pagination,
) -> tuple[list, PageMeta]:
    rows, total = await txn_repo.list_transactions(
        session,
        user_id=user_id,
        filters=filters,
        sort=sort,
        pagination=pagination,
    )

    # At least 1, so an empty result reports "page 1 of 1" rather than
    # "page 1 of 0", which reads as broken.
    total_pages = max(1, math.ceil(total / pagination.page_size))

    meta = PageMeta(
        page=pagination.page,
        page_size=pagination.page_size,
        total_items=total,
        total_pages=total_pages,
        has_next=pagination.page < total_pages,
        has_previous=pagination.page > 1,
    )
    return rows, meta


async def get_one(session: AsyncSession, *, user_id: int, transaction_id: str):
    transaction = await txn_repo.get_transaction(
        session, user_id=user_id, transaction_id=transaction_id
    )
    if transaction is None:
        raise TransactionNotFoundError(
            f"No transaction with id {transaction_id!r}.",
            details={"transactionId": transaction_id},
        )
    return transaction


async def facets(session: AsyncSession, *, user_id: int) -> dict:
    return await txn_repo.get_facets(session, user_id=user_id)


async def category_breakdown(
    session: AsyncSession, *, user_id: int, filters: TransactionFilters
) -> list[dict]:
    return await analytics_repo.spend_by_category(
        session, user_id=user_id, filters=filters
    )


async def monthly_trend(
    session: AsyncSession, *, user_id: int, filters: TransactionFilters
) -> list[dict]:
    """Monthly totals, with empty months filled in.

    Postgres returns only months that have rows. A gap in spending must
    render as a dip, not as the line skipping over it and implying a
    continuity that is not there — so the gaps are filled here rather than
    with a `generate_series` join, which would complicate the query for
    what is a presentation concern.
    """
    rows = await analytics_repo.spend_by_month(
        session, user_id=user_id, filters=filters
    )
    if not rows:
        return []

    by_month = {row["month"]: row for row in rows}

    start_year, start_month = (int(p) for p in rows[0]["month"].split("-"))
    end_year, end_month = (int(p) for p in rows[-1]["month"].split("-"))

    filled: list[dict] = []
    year, month = start_year, start_month

    while (year, month) <= (end_year, end_month):
        key = f"{year}-{month:02d}"
        filled.append(
            by_month.get(key, {"month": key, "total": 0, "transaction_count": 0})
        )
        month += 1
        if month > 12:
            month = 1
            year += 1

    return filled


async def summary(
    session: AsyncSession, *, user_id: int, filters: TransactionFilters
) -> dict:
    return await analytics_repo.spend_summary(
        session, user_id=user_id, filters=filters
    )
