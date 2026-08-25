"""v1 API surface.

Each resource gets its own module. This file only aggregates them, so the
set of endpoints the API exposes is readable in one place.
"""

from fastapi import APIRouter

api_router = APIRouter()

# Wired up as each resource module lands. The transaction and analytics
# schemas are pinned to the shape of the seed dataset, so those routers are
# added once `data/transactions.json` is in place.
#
# from app.api.v1 import analytics, rewards, transactions
#
# api_router.include_router(
#     transactions.router, prefix="/transactions", tags=["transactions"]
# )
# api_router.include_router(
#     analytics.router, prefix="/analytics", tags=["analytics"]
# )
# api_router.include_router(rewards.router, prefix="/rewards", tags=["rewards"])
