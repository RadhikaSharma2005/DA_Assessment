"""Application configuration.

All settings are read from the environment (see `.env.example`). Nothing
in the codebase reads `os.environ` directly — everything goes through the
`settings` singleton so configuration has exactly one entry point.
"""

from functools import lru_cache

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
        """SQLAlchemy needs the driver named explicitly in the scheme."""
        dsn = str(self.database_url)
        if dsn.startswith("postgresql+"):
            return dsn
        return dsn.replace("postgresql://", "postgresql+asyncpg://", 1)


@lru_cache
def get_settings() -> Settings:
    return Settings()  # type: ignore[call-arg]


settings = get_settings()
