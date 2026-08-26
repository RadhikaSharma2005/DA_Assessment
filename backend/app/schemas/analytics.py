"""Response models for the spend analytics endpoints."""

from __future__ import annotations

import datetime as dt
import decimal

from pydantic import Field

from app.schemas.common import ApiModel


class CategorySpend(ApiModel):
    category: str
    total: decimal.Decimal
    transaction_count: int
    share: float = Field(description="Fraction of the grand total, 0 to 1.")


class MonthlySpend(ApiModel):
    month: str = Field(description="YYYY-MM. Sort key and stable React key.")
    total: decimal.Decimal
    transaction_count: int


class SpendSummary(ApiModel):
    """The dashboard headline figures.

    Computed in Postgres over the whole filtered set, not over the page the
    browser happens to hold. Summing NUMERIC in the database is also exact,
    which summing the same values as JavaScript floats would not be.
    """

    total_spent: decimal.Decimal = Field(
        description="Settled payments only. Pending and failed were never "
        "charged, so neither counts as spend."
    )
    transaction_count: int = Field(description="Every status.")
    settled_count: int
    average_transaction: decimal.Decimal
    coins_earned: int
    earliest: dt.datetime | None = None
    latest: dt.datetime | None = None
