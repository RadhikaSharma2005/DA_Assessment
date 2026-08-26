"""Reward catalogue, coin balance, and redemption."""

from __future__ import annotations

from fastapi import APIRouter, status

from app.api.deps import CurrentUserId, SessionDep
from app.schemas.common import ErrorResponse
from app.schemas.reward import (
    BalanceOut,
    RedeemRequest,
    RedemptionOut,
    RewardOut,
)
from app.services import rewards as service

router = APIRouter()


@router.get(
    "",
    response_model=list[RewardOut],
    summary="Reward catalogue",
    description=(
        "Withdrawn rewards are included with `isAvailable: false` rather "
        "than hidden, so the client can show what the programme offers "
        "without a second request."
    ),
)
async def list_rewards(session: SessionDep) -> list[RewardOut]:
    return [
        RewardOut.model_validate(reward)
        for reward in await service.list_catalogue(session)
    ]


@router.get(
    "/balance",
    response_model=BalanceOut,
    summary="Coin balance",
    description=(
        "Derived from the ledger: coins earned on settled payments minus "
        "coins spent on redemptions. Not a stored counter, so it cannot "
        "drift out of step with the transactions behind it."
    ),
)
async def get_balance(session: SessionDep, user_id: CurrentUserId) -> BalanceOut:
    return BalanceOut.model_validate(
        await service.get_balance(session, user_id=user_id)
    )


@router.post(
    "/redeem",
    response_model=RedemptionOut,
    status_code=status.HTTP_201_CREATED,
    summary="Redeem a reward",
    description=(
        "Creates a redemption, or refuses with a specific reason.\n\n"
        "The balance check and the insert run inside one transaction with a "
        "row-level lock on the user, so two simultaneous requests cannot "
        "both spend the same coins.\n\n"
        "**Failure modes**\n\n"
        "| Status | Code | Meaning |\n"
        "| --- | --- | --- |\n"
        "| 404 | `REWARD_NOT_FOUND` | No reward with that id |\n"
        "| 409 | `REWARD_UNAVAILABLE` | Exists, but withdrawn |\n"
        "| 422 | `INSUFFICIENT_BALANCE` | Well-formed, but too few coins |\n\n"
        "422 rather than 400 for an insufficient balance: the request is "
        "understood and syntactically valid, it simply cannot be processed "
        "given current state."
    ),
    responses={
        404: {"model": ErrorResponse, "description": "Reward does not exist"},
        409: {"model": ErrorResponse, "description": "Reward withdrawn"},
        422: {"model": ErrorResponse, "description": "Not enough coins"},
    },
)
async def redeem(
    session: SessionDep, user_id: CurrentUserId, payload: RedeemRequest
) -> RedemptionOut:
    return RedemptionOut.model_validate(
        await service.redeem(
            session, user_id=user_id, reward_id=payload.reward_id
        )
    )
