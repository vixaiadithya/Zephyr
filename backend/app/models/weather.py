import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, Date, DateTime, Enum, Float, ForeignKey, Integer, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.db.database import Base


def utcnow():
    return datetime.now(timezone.utc)


class WeatherRequest(Base):
    """Persisted user weather request with location, coordinates, and date range."""

    __tablename__ = "weather_requests"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    location_name = Column(String(200), nullable=False)
    country = Column(String(16), nullable=True)
    state = Column(String(120), nullable=True)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    start_date = Column(Date, nullable=False)
    end_date = Column(Date, nullable=False)
    request_type = Column(
        Enum("current", "forecast", "historical", name="weather_request_type"),
        nullable=False,
        default="current",
    )
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    records = relationship(
        "WeatherRecord",
        back_populates="request",
        cascade="all, delete-orphan",
        order_by="WeatherRecord.recorded_at",
    )


class WeatherRecord(Base):
    """Actual weather observation or forecast entry retrieved from OpenWeather."""

    __tablename__ = "weather_records"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    request_id = Column(
        UUID(as_uuid=True),
        ForeignKey("weather_requests.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    recorded_at = Column(DateTime(timezone=True), nullable=False)
    temperature_c = Column(Float, nullable=False)
    feels_like_c = Column(Float, nullable=True)
    temp_min_c = Column(Float, nullable=True)
    temp_max_c = Column(Float, nullable=True)
    humidity = Column(Integer, nullable=True)
    pressure_hpa = Column(Integer, nullable=True)
    wind_speed_ms = Column(Float, nullable=True)
    wind_deg = Column(Integer, nullable=True)
    visibility_m = Column(Integer, nullable=True)
    clouds_pct = Column(Integer, nullable=True)
    weather_main = Column(String(64), nullable=True)
    weather_description = Column(String(160), nullable=True)
    weather_icon = Column(String(24), nullable=True)
    sunrise = Column(DateTime(timezone=True), nullable=True)
    sunset = Column(DateTime(timezone=True), nullable=True)
    data_source = Column(String(64), nullable=False)
    retrieved_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    request = relationship("WeatherRequest", back_populates="records")
