"""Domain errors and their HTTP representation.

Services raise domain errors and know nothing about HTTP. `main.py`
registers handlers that translate them into responses. That keeps the
business layer free of framework concerns and gives every error the same
JSON envelope:

    {"error": {"code": "INSUFFICIENT_BALANCE", "message": "...", "details": {...}}}

A stable machine-readable `code` means the frontend can branch on the
failure reason without string-matching a human message.
"""

from __future__ import annotations

from typing import Any

from fastapi import status


class DomainError(Exception):
    """Base for every expected, business-level failure."""

    code: str = "INTERNAL_ERROR"
    status_code: int = status.HTTP_500_INTERNAL_SERVER_ERROR
    message: str = "Something went wrong."

    def __init__(
        self,
        message: str | None = None,
        details: dict[str, Any] | None = None,
    ) -> None:
        self.message = message or self.message
        self.details = details or {}
        super().__init__(self.message)

    def to_dict(self) -> dict[str, Any]:
        payload: dict[str, Any] = {"code": self.code, "message": self.message}
        if self.details:
            payload["details"] = self.details
        return {"error": payload}


class NotFoundError(DomainError):
    code = "NOT_FOUND"
    status_code = status.HTTP_404_NOT_FOUND
    message = "The requested resource does not exist."


class TransactionNotFoundError(NotFoundError):
    code = "TRANSACTION_NOT_FOUND"
    message = "No transaction with that id."


class RewardNotFoundError(NotFoundError):
    code = "REWARD_NOT_FOUND"
    message = "No reward with that id."


class RewardUnavailableError(DomainError):
    """The reward exists but cannot currently be redeemed."""

    code = "REWARD_UNAVAILABLE"
    status_code = status.HTTP_409_CONFLICT
    message = "This reward is not available for redemption."


class InsufficientBalanceError(DomainError):
    """Redeem attempted with fewer coins than the reward costs.

    422 rather than 400: the request is well-formed and understood, but
    cannot be processed given current state.
    """

    code = "INSUFFICIENT_BALANCE"
    status_code = status.HTTP_422_UNPROCESSABLE_CONTENT
    message = "Not enough coins to redeem this reward."

    def __init__(self, *, balance: int, required: int) -> None:
        super().__init__(
            message=(
                f"Not enough coins to redeem this reward. "
                f"Balance is {balance}, this reward costs {required}."
            ),
            details={
                "balance": balance,
                "required": required,
                "shortfall": required - balance,
            },
        )


class InvalidFilterError(DomainError):
    """Filter values that parse correctly but are logically impossible."""

    code = "INVALID_FILTER"
    status_code = status.HTTP_400_BAD_REQUEST
    message = "The supplied filters are not valid."
