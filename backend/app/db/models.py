"""SQLAlchemy ORM models.

These mirror `db/schema.sql`, which is the authority — the schema is
created by running that file, not by `metadata.create_all`. Keeping the
DDL hand-written means constraints, generated columns and index
definitions stay readable in one place; the models exist so queries are
typed and composable.
"""

from __future__ import annotations

import datetime as dt
import decimal
import uuid

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    func,
)
from sqlalchemy.dialects.postgresql import UUID as PgUUID
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    email: Mapped[str] = mapped_column(Text, unique=True, nullable=False)
    display_name: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[dt.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    transactions: Mapped[list[Transaction]] = relationship(back_populates="user")
    redemptions: Mapped[list[Redemption]] = relationship(back_populates="user")


class Transaction(Base):
    __tablename__ = "transactions"
    __table_args__ = (
        CheckConstraint(
            "status IN ('SUCCESS', 'PENDING', 'FAILED')", name="ck_txn_status"
        ),
    )

    id: Mapped[str] = mapped_column(Text, primary_key=True)
    user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )

    occurred_at: Mapped[dt.datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    merchant: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[str] = mapped_column(Text, nullable=False)

    # Decimal, not float. SQLAlchemy maps NUMERIC to decimal.Decimal, which
    # keeps the exactness all the way from Postgres into Python. Casting to
    # float anywhere in between would reintroduce the drift the NUMERIC
    # column exists to prevent.
    amount: Mapped[decimal.Decimal] = mapped_column(Numeric(12, 2), nullable=False)

    currency: Mapped[str] = mapped_column(String(3), nullable=False, default="INR")
    status: Mapped[str] = mapped_column(Text, nullable=False)
    payment_method: Mapped[str] = mapped_column(Text, nullable=False)

    # A GENERATED ALWAYS ... STORED column. Never written by the
    # application: the database computes it from amount and status, so the
    # earning rule cannot drift from the stored value.
    coins_earned: Mapped[int] = mapped_column(
        Integer, nullable=False, server_default="0"
    )

    created_at: Mapped[dt.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    user: Mapped[User] = relationship(back_populates="transactions")


class Reward(Base):
    __tablename__ = "rewards"
    __table_args__ = (
        CheckConstraint(
            "kind IN ('voucher', 'cashback', 'subscription')", name="ck_reward_kind"
        ),
        CheckConstraint("cost_coins > 0", name="ck_reward_cost_positive"),
    )

    id: Mapped[str] = mapped_column(Text, primary_key=True)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    kind: Mapped[str] = mapped_column(Text, nullable=False)
    cost_coins: Mapped[int] = mapped_column(Integer, nullable=False)
    value_rupees: Mapped[decimal.Decimal] = mapped_column(
        Numeric(10, 2), nullable=False
    )
    terms: Mapped[str] = mapped_column(Text, nullable=False, default="")
    # Nullable: absent means "does not expire", which a 0 could not express.
    validity_days: Mapped[int | None] = mapped_column(Integer, nullable=True)
    is_available: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True
    )
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    created_at: Mapped[dt.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class Redemption(Base):
    __tablename__ = "redemptions"
    __table_args__ = (
        CheckConstraint("coins_spent > 0", name="ck_redemption_positive"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        PgUUID(as_uuid=True), primary_key=True, server_default=func.gen_random_uuid()
    )
    user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    reward_id: Mapped[str] = mapped_column(
        Text, ForeignKey("rewards.id", ondelete="RESTRICT"), nullable=False
    )

    # Captured at redemption time. If the catalogue price changes later, a
    # past redemption must still report what was actually paid.
    coins_spent: Mapped[int] = mapped_column(Integer, nullable=False)

    created_at: Mapped[dt.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    user: Mapped[User] = relationship(back_populates="redemptions")
    reward: Mapped[Reward] = relationship()
