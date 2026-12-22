"""
NammaRoute FastAPI Application.
Entrypoint for the backend server.
"""

import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.engine.fares import fare_engine
from app.routers import (
    config, routes, stats, wards, policy,
    journey, chat, grievances, health, places
)

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger("nammaroute")

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup check
    logger.info("==================================================")
    logger.info("   NammaRoute Transit Affordability Backend       ")
    logger.info("==================================================")
    logger.info(f"Loaded single source of truth: {fare_engine.fares_path}")
    logger.info(f"Unverified fares present: {fare_engine.unverified_fares_exist()} ({fare_engine.unverified_fare_count()} entries)")
    
    if settings.GEMINI_API_KEY:
        logger.info(f"Gemini API key configured. Model: {settings.GEMINI_MODEL}")
    else:
        logger.warning(
            "GEMINI_API_KEY not set. Gemini assistant running in deterministic canned fallback mode "
            "(English + Tamil supported)."
        )
    logger.info("Ready to accept requests on port 8000.")
    yield
    logger.info("NammaRoute backend shutting down.")

app = FastAPI(
    title=settings.APP_NAME,
    version=settings.VERSION,
    lifespan=lifespan
)

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount all routers
app.include_router(config.router)
app.include_router(routes.router)
app.include_router(stats.router)
app.include_router(wards.router)
app.include_router(policy.router)
app.include_router(journey.router)
app.include_router(chat.router)
app.include_router(grievances.router)
app.include_router(health.router)
app.include_router(places.router)

@app.get("/")
def root():
    return {
        "app": settings.APP_NAME,
        "version": settings.VERSION,
        "docs": "/docs",
        "health": "/api/health"
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)

