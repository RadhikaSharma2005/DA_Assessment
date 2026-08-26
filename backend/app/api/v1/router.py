"""v1 API surface.

Each resource has its own module. This file only aggregates them, so the
full set of endpoints is readable in one place:

    GET  /api/v1/transactions          list, filter, sort, paginate
    GET  /api/v1/transactions/facets   distinct filter values
    GET  /api/v1/transactions/{id}     one transaction

    GET  /api/v1/analytics/summary     headline figures
    GET  /api/v1/analytics/by-category spend per category
    GET  /api/v1/analytics/monthly     spend per month

    GET  /api/v1/rewards               catalogue
    GET  /api/v1/rewards/balance       coin balance
    POST /api/v1/rewards/redeem        redeem a reward
"""

from fastapi import APIRouter

from app.api.v1 import analytics, rewards, transactions

api_router = APIRouter()

api_router.include_router(
    transactions.router, prefix="/transactions", tags=["transactions"]
)
api_router.include_router(analytics.router, prefix="/analytics", tags=["analytics"])
api_router.include_router(rewards.router, prefix="/rewards", tags=["rewards"])
