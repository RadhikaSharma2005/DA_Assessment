"""Request and response models for transactions."""

from __future__ import annotations

import datetime as dt
import decimal
from enum import Enum
from typing import Literal

from pydantic import Field, field_validator, model_validator

from app.schemas.common import ApiModel


class TransactionStatus(str, Enum):
    SUCCESS = "SUCCESS"
    PENDING = "PENDING"
    FAILED = "FAILED"


class SortField(str, Enum):
    """Whitelist of sortable columns.

    An enum rather than a free-text parameter: the value reaches an
    ORDER BY, and accepting arbitrary text there is how SQL injection
    happens. FastAPI rejects anything outside this set with a 422 before
    the handler runs.
    """

    OCCURRED_AT = "occurredAt"
    AMOUNT = "amount"
    MERCHANT = "merchant"


class SortDirection(str, Enum):
    ASC = "asc"
    DESC = "desc"


class TransactionOut(ApiModel):
    id: str
    occurred_at: dt.datetime
    merchant: str
    category: str
    # Serialised as a JSON number with two decimals. Decimal is kept all
    # the way from Postgres so no float rounding creeps in server-side.
    amount: decimal.Decimal
    currency: str
    status: TransactionStatus
    payment_method: str
    coins_earned: int


class TransactionFilters(ApiModel):
    """Every filter, combinable.

    A *query parameter model*: the route annotates it as
    `Annotated[TransactionFilters, Query()]`, and FastAPI maps each field
    to a query parameter. That gives one typed object instead of a dozen
    loose arguments, with validation and OpenAPI documentation for free.

    Constraints are declared with `Field`, not `Query`. A query parameter
    model is still an ordinary Pydantic model — `Query()` markers belong on
    the route signature, and putting them on the fields stops FastAPI
    recognising the class as a parameter model at all.

    The list fields must not be `list[X] | None` either. Under `Depends()`
    an Optional list is dropped from the parameter set entirely — the
    filter silently never applies and every row comes back. An empty list
    already means "no filter" to every consumer here.
    """

    search: str | None = Field(
        default=None,
        max_length=100,
        description="Case-insensitive substring match on merchant name.",
    )

    category: list[str] = Field(
        default_factory=list,
        description="Repeatable. Any match. Omit for all categories.",
    )

    status: list[TransactionStatus] = Field(
        default_factory=list,
        description="Repeatable. Any match. Omit for all statuses.",
    )

    date_from: dt.date | None = Field(
        default=None, description="Inclusive lower bound (UTC)."
    )
    date_to: dt.date | None = Field(
        default=None, description="Inclusive upper bound (UTC)."
    )

    amount_min: decimal.Decimal | None = Field(
        default=None, ge=0, description="Inclusive, in rupees."
    )
    amount_max: decimal.Decimal | None = Field(
        default=None, ge=0, description="Inclusive, in rupees."
    )

    @field_validator("search")
    @classmethod
    def blank_search_is_no_search(cls, value: str | None) -> str | None:
        """An empty or whitespace-only query must not filter everything out."""
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None

    @model_validator(mode="after")
    def ranges_must_be_ordered(self) -> TransactionFilters:
        """Reject impossible ranges rather than silently returning nothing.

        `dateFrom > dateTo` always yields zero rows. Answering 200 with an
        empty list would look like "no matching data" when the real problem
        is a malformed request, so this raises and becomes a 422.
        """
        if (
            self.date_from is not None
            and self.date_to is not None
            and self.date_from > self.date_to
        ):
            raise ValueError("dateFrom must not be later than dateTo")

        if (
            self.amount_min is not None
            and self.amount_max is not None
            and self.amount_min > self.amount_max
        ):
            raise ValueError("amountMin must not be greater than amountMax")

        return self


class TransactionSort(ApiModel):
    sort_by: SortField = Field(
        default=SortField.OCCURRED_AT, description="Column to order by."
    )
    sort_dir: SortDirection = Field(default=SortDirection.DESC)


class Pagination(ApiModel):
    page: int = Field(default=1, ge=1)
    # Capped: an unbounded page size would let one request pull all 10,000
    # rows and defeat the point of paginating.
    page_size: int = Field(default=25, ge=1, le=200)


class TransactionQuery(TransactionFilters):
    """Filters, sort and pagination as a single query parameter model.

    Deliberately one model rather than three.

    **FastAPI supports exactly one query parameter model per route.** Given
    two or more, it silently stops treating any of them as parameter models
    and falls back to expecting scalar query parameters named after the
    arguments — so `?category=Travel` is ignored and `?filters=` is
    demanded instead. There is no warning; the filters simply never apply.

    Inheriting from `TransactionFilters` means an instance *is* a valid
    filter object, so it can be passed straight to the repository, while
    `sort` and `pagination` expose the other two groupings the service
    expects.
    """

    sort_by: SortField = Field(
        default=SortField.OCCURRED_AT, description="Column to order by."
    )
    sort_dir: SortDirection = Field(default=SortDirection.DESC)

    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=25, ge=1, le=200)

    @property
    def sort(self) -> TransactionSort:
        return TransactionSort(sort_by=self.sort_by, sort_dir=self.sort_dir)

    @property
    def pagination(self) -> Pagination:
        return Pagination(page=self.page, page_size=self.page_size)


class TransactionFacets(ApiModel):
    """The distinct values present in the data, for building filter UI.

    Returned from the database rather than hardcoded in the frontend, so
    the filter options can never drift from what is actually stored.
    """

    categories: list[str]
    statuses: list[str]
    payment_methods: list[str]
    min_amount: decimal.Decimal
    max_amount: decimal.Decimal
    earliest: dt.datetime | None
    latest: dt.datetime | None
    total_transactions: int


SortColumnLiteral = Literal["occurred_at", "amount", "merchant"]
