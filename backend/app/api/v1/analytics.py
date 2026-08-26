"""Spend analytics endpoints.

Each accepts the same filter parameters as the transaction list, so the
charts reflect exactly the selection the table is showing. That is what
makes the two-way filtering on the dashboard consistent rather than
approximately consistent.
"""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Query

from app.api.deps import CurrentUserId, SessionDep
from app.schemas.analytics import CategorySpend, MonthlySpend, SpendSummary
from app.schemas.transaction import TransactionFilters
from app.services import transactions as service

router = APIRouter()


@router.get(
    "/summary",
    response_model=SpendSummary,
    summary="Headline figures",
    description=(
        "Totals for the current filter selection, summed in PostgreSQL over "
        "NUMERIC so the arithmetic is exact. Only settled payments count "
        "towards money spent; the transaction count covers every status."
    ),
)
async def get_summary(
    session: SessionDep,
    user_id: CurrentUserId,
    filters: Annotated[TransactionFilters, Query()],
) -> SpendSummary:
    return SpendSummary.model_validate(
        await service.summary(session, user_id=user_id, filters=filters)
    )


@router.get(
    "/by-category",
    response_model=list[CategorySpend],
    summary="Spend by category",
    description="Largest first. Settled payments only.",
)
async def by_category(
    session: SessionDep,
    user_id: CurrentUserId,
    filters: Annotated[TransactionFilters, Query()],
) -> list[CategorySpend]:
    rows = await service.category_breakdown(
        session, user_id=user_id, filters=filters
    )
    return [CategorySpend.model_validate(row) for row in rows]


@router.get(
    "/monthly",
    response_model=list[MonthlySpend],
    summary="Monthly spend trend",
    description=(
        "Oldest first. Months with no settled spending are returned with a "
        "zero total rather than omitted, so a gap renders as a dip instead "
        "of the chart skipping over it."
    ),
)
async def monthly(
    session: SessionDep,
    user_id: CurrentUserId,
    filters: Annotated[TransactionFilters, Query()],
) -> list[MonthlySpend]:
    rows = await service.monthly_trend(session, user_id=user_id, filters=filters)
    return [MonthlySpend.model_validate(row) for row in rows]
