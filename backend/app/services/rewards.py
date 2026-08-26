"""Reward and redemption business logic.

Raises domain errors and knows nothing about HTTP. `main.py` turns those
into status codes, so this module can be tested and reused without a
request context.
"""

from __future__ import annotations

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import (
    InsufficientBalanceError,
    RewardNotFoundError,
    RewardUnavailableError,
)
from app.repositories import rewards as repo


async def list_catalogue(session: AsyncSession) -> list:
    return await repo.list_rewards(session)


async def get_balance(session: AsyncSession, *, user_id: int) -> dict:
    return await repo.get_balance(session, user_id=user_id)


async def redeem(
    session: AsyncSession, *, user_id: int, reward_id: str
) -> dict:
    """Redeems a reward, or refuses with a specific reason.

    The whole method runs inside one database transaction, and the order of
    operations is deliberate:

      1. Lock the user row. Everything after this is serialised per user.
      2. Look the reward up  -> 404 if it does not exist.
      3. Check availability  -> 409 if withdrawn.
      4. Read the balance    -> 422 if insufficient.
      5. Insert the redemption and commit.

    The balance is read *after* the lock, not before. Reading first and
    locking later would leave exactly the race the lock exists to close:
    two requests could both read 500, both approve a 400-coin reward, and
    both insert.
    """
    # 1. Serialise concurrent redemptions for this user.
    await repo.lock_user(session, user_id=user_id)

    # 2. The reward must exist. 404 — nothing about the request state can
    #    make a non-existent id valid.
    reward = await repo.get_reward(session, reward_id)
    if reward is None:
        raise RewardNotFoundError(
            f"No reward with id {reward_id!r}.",
            details={"rewardId": reward_id},
        )

    # 3. It exists but has been withdrawn. 409, not 404: the resource is
    #    real, the request simply conflicts with its current state.
    if not reward.is_available:
        raise RewardUnavailableError(
            f"{reward.name} is not currently available.",
            details={"rewardId": reward_id},
        )

    # 4. Affordability, read under the lock.
    ledger = await repo.get_balance(session, user_id=user_id)
    balance = ledger["balance"]

    if balance < reward.cost_coins:
        # 422: the request is well-formed and understood, but cannot be
        # processed given current state.
        raise InsufficientBalanceError(
            balance=balance, required=reward.cost_coins
        )

    # 5. Record it. Committing releases the lock.
    redemption = await repo.insert_redemption(
        session,
        user_id=user_id,
        reward_id=reward.id,
        coins_spent=reward.cost_coins,
    )
    await session.commit()

    return {
        "id": redemption.id,
        "reward_id": reward.id,
        "reward_name": reward.name,
        "coins_spent": redemption.coins_spent,
        "redeemed_at": redemption.created_at,
        # The authoritative post-redemption figure. The client replaces its
        # optimistic value with this rather than recomputing, so the two can
        # never drift.
        "balance_after": balance - reward.cost_coins,
    }
