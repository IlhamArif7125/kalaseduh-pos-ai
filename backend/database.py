from __future__ import annotations

import os
from pathlib import Path
from typing import Generator

from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

ROOT_DIR = Path(__file__).resolve().parent.parent
load_dotenv(dotenv_path=ROOT_DIR / ".env")


def normalize_database_url(raw_url: str) -> str:
    """Ensure SQLAlchemy uses the psycopg v3 driver for PostgreSQL URLs."""
    url = raw_url.strip()
    if url.startswith("postgres://"):
        return url.replace("postgres://", "postgresql+psycopg://", 1)
    if url.startswith("postgresql://"):
        return url.replace("postgresql://", "postgresql+psycopg://", 1)
    return url


RAW_DATABASE_URL = os.getenv("DATABASE_URL", "")
if not RAW_DATABASE_URL:
    raise RuntimeError("DATABASE_URL is not configured in .env")

DATABASE_URL = normalize_database_url(RAW_DATABASE_URL)

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.8-flash").strip() or "gemini-3.8-flash"
ADMIN_PIN = os.getenv("ADMIN_PIN", "").strip()
CASHIER_PIN = os.getenv("CASHIER_PIN", "112233").strip() or "112233"

engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,
    pool_size=5,
    max_overflow=10,
    pool_recycle=300,
    pool_timeout=30,
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db() -> Generator[Session, None, None]:
    """Provide a scoped SQLAlchemy session per request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
