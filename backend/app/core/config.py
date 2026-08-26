"""Application configuration.

All settings are read from the environment (see `.env.example`). Nothing
in the codebase reads `os.environ` directly — everything goes through the
`settings` singleton so configuration has exactly one entry point.
"""

from functools import lru_cache
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from pydantic import Field, PostgresDsn, computed_field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # --- App ---
    app_name: str = "Tally API"
    environment: str = Field(default="development")
    debug: bool = Field(default=True)

    # --- Database ---
    # Supplied as a single DSN so the app is host-agnostic (local, Docker,
    # or a managed Postgres) without changing code.
    database_url: PostgresDsn

    # Connection pool. Modest defaults — this is a single-user demo app,
    # not a service that needs to saturate Postgres.
    db_pool_size: int = Field(default=5, ge=1)
    db_max_overflow: int = Field(default=10, ge=0)
    db_echo: bool = Field(default=False)

    # --- CORS ---
    # The Next.js dev server. Comma-separated in the environment.
    cors_origins: str = Field(default="http://localhost:3000")

    # --- Rewards / coin economy ---
    # Business rules live in configuration rather than being hardcoded in
    # the service, so they can be tuned without a code change.
    coins_per_rupee_divisor: int = Field(default=100, ge=1)
    max_coins_per_transaction: int = Field(default=50, ge=1)

    # The app is single-user for this exercise. See ASSUMPTIONS.md.
    demo_user_email: str = Field(default="demo@tally.app")

    @computed_field  # type: ignore[prop-decorator]
    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @computed_field  # type: ignore[prop-decorator]
    @property
    def async_database_url(self) -> str:
        """The DSN, normalised for asyncpg.

        Two adjustments, both needed the moment this runs anywhere other
        than a local machine:

        1. The driver is named explicitly in the scheme, which SQLAlchemy
           requires to pick an async dialect.

        2. `sslmode` is stripped. Every managed Postgres — Neon, Render,
           Supabase, Railway — hands out a DSN ending `?sslmode=require`.
           That is libpq's parameter; asyncpg does not accept it and fails
           with `connect() got an unexpected keyword argument 'sslmode'`.
           TLS is still used: `connect_args` in db/session.py sets it from
           `database_requires_ssl` below.
        """
        dsn = str(self.database_url)

        if not dsn.startswith("postgresql+"):
            dsn = dsn.replace("postgresql://", "postgresql+asyncpg://", 1)

        # Drop the libpq-only parameters asyncpg rejects.
        parsed = urlsplit(dsn)
        if parsed.query:
            kept = [
                (k, v)
                for k, v in parse_qsl(parsed.query, keep_blank_values=True)
                if k not in {"sslmode", "channel_binding", "options"}
            ]
            dsn = urlunsplit(parsed._replace(query=urlencode(kept)))

        return dsn

    @computed_field  # type: ignore[prop-decorator]
    @property
    def database_requires_ssl(self) -> bool:
        """Whether to negotiate TLS to the database.

        True when the original DSN asked for it, which every hosted
        provider does. Local Postgres normally has no certificate, so
        demanding TLS there would fail to connect.
        """
        query = urlsplit(str(self.database_url)).query
        sslmode = dict(parse_qsl(query)).get("sslmode", "")
        return sslmode in {"require", "verify-ca", "verify-full"}


@lru_cache
def get_settings() -> Settings:
    return Settings()  # type: ignore[call-arg]


settings = get_settings()
