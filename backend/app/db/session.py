"""Database engine, session factory, and the FastAPI session dependency.

This is the only module that knows how a connection is created. Routes
never touch the engine; they depend on `get_session`, which yields a
session and guarantees it is closed.
"""

from __future__ import annotations

from collections.abc import AsyncGenerator

from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from app.core.config import settings

engine = create_async_engine(
    settings.async_database_url,
    echo=settings.db_echo,
    pool_size=settings.db_pool_size,
    max_overflow=settings.db_max_overflow,
    # Checks a pooled connection is alive before handing it out. Hosted
    # Postgres closes idle connections aggressively, and without this the
    # first request after a quiet spell fails on a dead socket.
    pool_pre_ping=True,
    # TLS, when the DSN asked for it. asyncpg takes `ssl` here rather than
    # `sslmode` in the URL — see Settings.async_database_url.
    connect_args={"ssl": True} if settings.database_requires_ssl else {},
)

SessionFactory = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autoflush=False,
)


async def get_session() -> AsyncGenerator[AsyncSession, None]:
    """FastAPI dependency. Yields a session scoped to one request."""
    async with SessionFactory() as session:
        try:
            yield session
        except Exception:
            await session.rollback()
            raise


async def dispose_engine() -> None:
    """Called on application shutdown so connections close cleanly."""
    await engine.dispose()
