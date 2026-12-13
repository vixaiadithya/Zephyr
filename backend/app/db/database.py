from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker
from app.core.config import get_settings

settings = get_settings()

_db_url = settings.DATABASE_URL
if _db_url.startswith("postgresql://"):
    _db_url = _db_url.replace("postgresql://", "postgresql+psycopg://", 1)

# Supabase/PostgreSQL engine; only created if DATABASE_URL is configured
engine = (
    create_engine(
        _db_url,
        pool_pre_ping=True,
        pool_size=5,
        max_overflow=10,
    )
    if _db_url
    else None
)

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
