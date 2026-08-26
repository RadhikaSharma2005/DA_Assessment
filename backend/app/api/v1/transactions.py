"""Transaction endpoints.

These handlers only translate between HTTP and the service layer. All
querying lives in `repositories/`, all rules in `services/`.
"""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Path, Query

from app.api.deps import CurrentUserId, SessionDep
from app.schemas.common import ErrorResponse, Page
from app.schemas.transaction import (
    TransactionFacets,
    TransactionOut,
    TransactionQuery,
)
from app.services import transactions as service

router = APIRouter()


@router.get(
    "",
    response_model=Page[TransactionOut],
    summary="List transactions",
    description=(
        "Filtering, sorting and pagination are all applied in PostgreSQL. "
        "Only the requested page crosses the wire — the full dataset is "
        "never sent to the client.\n\n"
        "Filters combine with AND; repeated `category` or `status` values "
        "combine with OR within their own group."
    ),
    responses={422: {"model": ErrorResponse, "description": "Invalid parameters"}},
)
async def list_transactions(
    session: SessionDep,
    user_id: CurrentUserId,
    query: Annotated[TransactionQuery, Query()],
) -> Page[TransactionOut]:
    # `query` is itself a TransactionFilters, so it doubles as the filter
    # argument. See the note on TransactionQuery for why this is one model
    # and not three.
    rows, meta = await service.list_page(
        session,
        user_id=user_id,
        filters=query,
        sort=query.sort,
        pagination=query.pagination,
    )
    return Page[TransactionOut](
        items=[TransactionOut.model_validate(row) for row in rows], meta=meta
    )


@router.get(
    "/facets",
    response_model=TransactionFacets,
    summary="Distinct filter values",
    description=(
        "The categories, statuses, payment methods, amount bounds and date "
        "range actually present in the data. Returned from the database so "
        "the filter UI can never offer an option that matches nothing."
    ),
)
async def get_facets(
    session: SessionDep, user_id: CurrentUserId
) -> TransactionFacets:
    return TransactionFacets.model_validate(
        await service.facets(session, user_id=user_id)
    )


@router.get(
    "/{transaction_id}",
    response_model=TransactionOut,
    summary="Get one transaction",
    responses={404: {"model": ErrorResponse, "description": "No such transaction"}},
)
async def get_transaction(
    session: SessionDep,
    user_id: CurrentUserId,
    transaction_id: Annotated[str, Path(max_length=64)],
) -> TransactionOut:
    return TransactionOut.model_validate(
        await service.get_one(
            session, user_id=user_id, transaction_id=transaction_id
        )
    )
