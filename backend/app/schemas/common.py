"""Shared response shapes and the snake_case -> camelCase boundary."""

from __future__ import annotations

from typing import Generic, TypeVar

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

T = TypeVar("T")


class ApiModel(BaseModel):
    """Base for every response model.

    Python and Postgres use snake_case; the JSON the frontend consumes uses
    camelCase. `alias_generator=to_camel` performs that conversion in one
    place, so `payment_method` in Python is serialised as `paymentMethod`
    without either side compromising on its own convention.

    `populate_by_name` lets the model still be constructed with the Python
    field names internally.
    """

    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        from_attributes=True,
    )


class PageMeta(ApiModel):
    """Everything a client needs to render pagination controls."""

    page: int = Field(description="1-based page number.")
    page_size: int
    total_items: int = Field(
        description="Rows matching the filters, across every page."
    )
    total_pages: int
    has_next: bool
    has_previous: bool


class Page(ApiModel, Generic[T]):
    """A page of results plus its metadata.

    Generic so `Page[TransactionOut]` documents itself correctly in the
    OpenAPI schema rather than degrading to a bare list.
    """

    items: list[T]
    meta: PageMeta


class ErrorDetail(ApiModel):
    code: str = Field(
        description="Stable machine-readable identifier. Clients branch on "
        "this, never on `message`."
    )
    message: str = Field(description="Human-readable explanation.")
    details: dict | None = None


class ErrorResponse(ApiModel):
    """The single envelope every expected failure is returned in."""

    error: ErrorDetail
