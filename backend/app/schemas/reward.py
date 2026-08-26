"""Request and response models for rewards and redemptions."""

from __future__ import annotations

import datetime as dt
import decimal
import uuid
from enum import Enum

from pydantic import Field

from app.schemas.common import ApiModel


class RewardKind(str, Enum):
    VOUCHER = "voucher"
    CASHBACK = "cashback"
    SUBSCRIPTION = "subscription"


class RewardOut(ApiModel):
    id: str
    name: str
    description: str
    kind: RewardKind
    cost_coins: int
    value_rupees: decimal.Decimal
    terms: str = Field(
        default="", description="Conditions shown before confirming."
    )
    validity_days: int | None = Field(
        default=None,
        description="Days the reward stays usable. Null means it does not expire.",
    )
    is_available: bool


class BalanceOut(ApiModel):
    """The coin ledger, shown in full rather than as a single number.

    Returning earned and spent alongside the balance means the client can
    explain the figure without a second request, and makes the arithmetic
    auditable from the API response alone.
    """

    balance: int = Field(description="coins_earned minus coins_spent.")
    coins_earned: int
    coins_spent: int
    redemption_count: int


class RedeemRequest(ApiModel):
    reward_id: str = Field(
        min_length=1,
        max_length=64,
        description="Id of the reward to redeem.",
    )


class RedemptionOut(ApiModel):
    id: uuid.UUID
    reward_id: str
    reward_name: str
    coins_spent: int
    redeemed_at: dt.datetime
    # The authoritative post-redemption balance, so the client replaces its
    # optimistic figure with the server's rather than recomputing locally.
    balance_after: int
