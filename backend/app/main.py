"""FastAPI application factory.

Responsibilities kept here and nowhere else: app construction, middleware,
exception handlers, lifespan. Route logic lives in `app/api/v1/`.
"""

from __future__ import annotations

import logging
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.encoders import jsonable_encoder
from fastapi.responses import JSONResponse
import asyncpg
from pydantic import ValidationError
from sqlalchemy.exc import SQLAlchemyError

logger = logging.getLogger(__name__)

from app.api.v1.router import api_router
from app.core.config import settings
from app.core.errors import DomainError
from app.db.session import dispose_engine


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncGenerator[None, None]:
    yield
    await dispose_engine()


def create_app() -> FastAPI:
    app = FastAPI(
        title=settings.app_name,
        version="1.0.0",
        description=(
            "Transactions, spend analytics and reward coins for the Tally "
            "credit-card app."
        ),
        lifespan=lifespan,
        docs_url="/docs",
        openapi_url="/openapi.json",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # --- Exception handlers -------------------------------------------------
    # Every failure leaves the API in the same envelope shape, so the
    # frontend has exactly one error contract to handle.

    @app.exception_handler(DomainError)
    async def handle_domain_error(_: Request, exc: DomainError) -> JSONResponse:
        return JSONResponse(status_code=exc.status_code, content=exc.to_dict())

    def validation_response(errors: list) -> JSONResponse:
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            content={
                "error": {
                    "code": "VALIDATION_ERROR",
                    "message": "One or more parameters are invalid.",
                    # `str` on the exception context: a ValueError raised by
                    # a custom validator is not JSON-serialisable as-is.
                    "details": {"fields": jsonable_encoder(errors)},
                }
            },
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(
        _: Request, exc: RequestValidationError
    ) -> JSONResponse:
        return validation_response(exc.errors())

    @app.exception_handler(ValidationError)
    async def handle_model_validation_error(
        _: Request, exc: ValidationError
    ) -> JSONResponse:
        """Catches validators on models injected with `Depends()`.

        FastAPI converts failures from its own request-parsing layer into
        `RequestValidationError`, but a Pydantic model resolved as a
        dependency raises Pydantic's `ValidationError` directly. Without
        this handler, a cross-field rule — `dateFrom` later than `dateTo`,
        say — escapes to the catch-all and returns 500 for what is plainly
        a bad request.
        """
        return validation_response(exc.errors())

    async def database_unavailable(_: Request, exc: Exception) -> JSONResponse:
        """Turns a database failure into the same envelope as everything else.

        Without this, an unreachable or misconfigured database produces a
        bare `Internal Server Error` with no JSON body — the one failure
        mode that would break a client's error handling, since every other
        response carries `{"error": {...}}`.

        503 rather than 500: the service itself is healthy, its dependency
        is not, and the condition is usually transient.

        The exception is logged in full server-side but never returned. A
        connection error's text contains the host, port and username from
        the DSN, and none of that belongs in an HTTP response.
        """
        logger.exception("Database error while handling request")
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={
                "error": {
                    "code": "DATABASE_UNAVAILABLE",
                    "message": (
                        "The database could not be reached. Please try again."
                    ),
                }
            },
        )

    # Three types, because a database failure does not arrive as one:
    #
    #   SQLAlchemyError        query-time errors, which SQLAlchemy wraps
    #   asyncpg.PostgresError  raw driver errors raised while *connecting*,
    #                          e.g. InvalidPasswordError — these happen
    #                          before SQLAlchemy's wrapping applies, so
    #                          registering only SQLAlchemyError misses them
    #   OSError                the server is unreachable at the socket level
    for exception_type in (SQLAlchemyError, asyncpg.PostgresError, OSError):
        app.add_exception_handler(exception_type, database_unavailable)

    @app.exception_handler(Exception)
    async def handle_unexpected_error(_: Request, exc: Exception) -> JSONResponse:
        """Last resort, so no request can ever escape without the envelope."""
        logger.exception("Unhandled error while handling request")
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={
                "error": {
                    "code": "INTERNAL_ERROR",
                    "message": "Something went wrong. Please try again.",
                }
            },
        )

    app.include_router(api_router, prefix="/api/v1")

    @app.get("/health", tags=["meta"], summary="Liveness probe")
    async def health() -> dict[str, str]:
        return {"status": "ok", "environment": settings.environment}

    return app


app = create_app()
