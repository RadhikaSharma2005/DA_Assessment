"""Shared route dependencies."""

from __future__ import annotations

from typing import Annotated

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.errors import NotFoundError
from app.db.session import get_session
from app.repositories import rewards as rewards_repo

SessionDep = Annotated[AsyncSession, Depends(get_session)]


async def get_current_user_id(session: SessionDep) -> int:
    """Resolves the acting user.

    Authentication is out of scope for this exercise, so the demo user is
    looked up by the email in configuration. Every query in the codebase is
    already scoped by `user_id`, so introducing real auth means changing
    only this function — decode a token, return the id — and nothing
    downstream.
    """
    user = await rewards_repo.get_default_user(session, settings.demo_user_email)
    if user is None:
        raise NotFoundError(
            "Demo user not found. Run the seed script first: "
            "`python -m scripts.seed`.",
            details={"email": settings.demo_user_email},
        )
    return user.id


CurrentUserId = Annotated[int, Depends(get_current_user_id)]
