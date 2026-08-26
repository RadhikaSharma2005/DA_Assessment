"""Data access for the reward catalogue and the coin ledger."""

from __future__ import annotations

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Redemption, Reward, Transaction, User


async def list_rewards(session: AsyncSession) -> list[Reward]:
    return list(
        (
            await session.scalars(
                select(Reward).order_by(Reward.sort_order, Reward.cost_coins)
            )
        ).all()
    )


async def get_reward(session: AsyncSession, reward_id: str) -> Reward | None:
    return await session.scalar(select(Reward).where(Reward.id == reward_id))


async def get_balance(session: AsyncSession, *, user_id: int) -> dict:
    """Derives the balance from the ledger.

    Earned minus spent, computed on demand rather than kept as a mutable
    counter. A stored balance can be written wrongly by any code path that
    forgets to update it, and once wrong it has no authority to be
    corrected against. Two aggregates are cheap; both columns are indexed.
    """
    earned = await session.scalar(
        select(func.coalesce(func.sum(Transaction.coins_earned), 0)).where(
            Transaction.user_id == user_id
        )
    )

    spent_row = (
        await session.execute(
            select(
                func.coalesce(func.sum(Redemption.coins_spent), 0),
                func.count(),
            ).where(Redemption.user_id == user_id)
        )
    ).one()

    earned_int = int(earned or 0)
    spent_int = int(spent_row[0] or 0)

    return {
        "balance": earned_int - spent_int,
        "coins_earned": earned_int,
        "coins_spent": spent_int,
        "redemption_count": int(spent_row[1] or 0),
    }


async def lock_user(session: AsyncSession, *, user_id: int) -> User | None:
    """Takes a row-level lock on the user for the rest of the transaction.

    This is what makes redemption safe under concurrency.

    Without it, two simultaneous redeem requests can both read a balance of
    500, both find it sufficient for a 400-coin reward, and both insert —
    leaving the user at -300. Reading the balance is not enough; the check
    and the insert have to be atomic with respect to each other.

    `FOR UPDATE` on the user row serialises every redemption for that user:
    the second request blocks until the first commits, then recomputes the
    balance and correctly finds it insufficient.

    A CHECK constraint cannot express this, because the balance is derived
    across two tables rather than stored in a column.
    """
    return await session.scalar(
        select(User).where(User.id == user_id).with_for_update()
    )


async def insert_redemption(
    session: AsyncSession, *, user_id: int, reward_id: str, coins_spent: int
) -> Redemption:
    redemption = Redemption(
        user_id=user_id, reward_id=reward_id, coins_spent=coins_spent
    )
    session.add(redemption)
    # Flush rather than commit: the caller owns the transaction boundary,
    # so the lock taken above stays held until the whole operation is done.
    await session.flush()
    await session.refresh(redemption)
    return redemption


async def get_default_user(session: AsyncSession, email: str) -> User | None:
    """The single demo user.

    Stands in for authentication, which is out of scope for this exercise.
    Every query is already scoped by `user_id`, so adding real auth means
    changing where the id comes from and nothing else.
    """
    return await session.scalar(select(User).where(User.email == email))
