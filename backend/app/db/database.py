from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker
from sqlalchemy.pool import NullPool
from app.core.config import get_settings

settings = get_settings()

_db_url = settings.DATABASE_URL
if _db_url.startswith("postgresql://"):
    _db_url = _db_url.replace("postgresql://", "postgresql+psycopg://", 1)

_use_null_pool = (
    settings.ENVIRONMENT == "production"
    or "pooler.supabase.com" in _db_url
    or ":6543" in _db_url
)

_engine_kwargs = {
    "pool_pre_ping": True,
    "connect_args": {"prepare_threshold": None},
}
if _use_null_pool:
    _engine_kwargs["poolclass"] = NullPool
else:
    _engine_kwargs["pool_size"] = 5
    _engine_kwargs["max_overflow"] = 10

# Supabase/PostgreSQL engine; only created if DATABASE_URL is configured
engine = create_engine(_db_url, **_engine_kwargs) if _db_url else None

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine) if engine else None
Base = declarative_base()


def get_db():
    """Yield a SQLAlchemy session for FastAPI dependency injection."""
    if SessionLocal is None:
        raise RuntimeError(
            "DATABASE_URL is not configured. Set DATABASE_URL in backend/.env to connect to Supabase PostgreSQL."
        )
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
