from datetime import date, datetime
from typing import List, Literal, Optional
from uuid import UUID
from pydantic import BaseModel, Field, model_validator


class LocationCandidate(BaseModel):
    name: str
    lat: float = Field(..., ge=-90.0, le=90.0)
    lon: float = Field(..., ge=-180.0, le=180.0)
    country: Optional[str] = None
    state: Optional[str] = None


class CurrentWeatherResponse(BaseModel):
    location_name: str
    country: Optional[str] = None
    lat: float
    lon: float
    recorded_at: datetime
    temperature_c: float
    feels_like_c: Optional[float] = None
    temp_min_c: Optional[float] = None
    temp_max_c: Optional[float] = None
    humidity: Optional[int] = None
    pressure_hpa: Optional[int] = None
    wind_speed_ms: Optional[float] = None
    wind_deg: Optional[int] = None
    visibility_m: Optional[int] = None
    clouds_pct: Optional[int] = None
    weather_main: Optional[str] = None
    weather_description: Optional[str] = None
    weather_icon: Optional[str] = None
    sunrise: Optional[datetime] = None
    sunset: Optional[datetime] = None
    data_source: str = "openweather_current"


class ForecastEntry(BaseModel):
    recorded_at: datetime
    temperature_c: float
    feels_like_c: Optional[float] = None
    temp_min_c: Optional[float] = None
    temp_max_c: Optional[float] = None
    humidity: Optional[int] = None
    pressure_hpa: Optional[int] = None
    wind_speed_ms: Optional[float] = None
    wind_deg: Optional[int] = None
    clouds_pct: Optional[int] = None
    weather_main: Optional[str] = None
    weather_description: Optional[str] = None
    weather_icon: Optional[str] = None
    pop_pct: Optional[int] = None


class DailyForecastSummary(BaseModel):
    date: date
    temp_min_c: float
    temp_max_c: float
    avg_humidity: Optional[int] = None
    pop_pct: Optional[int] = None
    weather_main: Optional[str] = None
    weather_description: Optional[str] = None
    weather_icon: Optional[str] = None
    entries: List[ForecastEntry]


class ForecastResponse(BaseModel):
    location_name: str
    country: Optional[str] = None
    lat: float
    lon: float
    days: List[DailyForecastSummary]
    data_source: str = "openweather_forecast"


class WeatherRecordOut(BaseModel):
    id: UUID
    recorded_at: datetime
    temperature_c: float
    feels_like_c: Optional[float] = None
    temp_min_c: Optional[float] = None
    temp_max_c: Optional[float] = None
    humidity: Optional[int] = None
    pressure_hpa: Optional[int] = None
    wind_speed_ms: Optional[float] = None
    wind_deg: Optional[int] = None
    visibility_m: Optional[int] = None
    clouds_pct: Optional[int] = None
    weather_main: Optional[str] = None
    weather_description: Optional[str] = None
    weather_icon: Optional[str] = None
    sunrise: Optional[datetime] = None
    sunset: Optional[datetime] = None
    data_source: str
    retrieved_at: datetime

    model_config = {"from_attributes": True}


class WeatherRequestCreate(BaseModel):
    location_name: str = Field(..., min_length=1, max_length=200)
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    start_date: date
    end_date: date
    request_type: Literal["current", "forecast", "historical"] = "current"

    @model_validator(mode="after")
    def validate_dates(self):
        if self.start_date > self.end_date:
            raise ValueError("start_date must not be after end_date.")
        return self


class WeatherRequestUpdate(BaseModel):
    location_name: Optional[str] = Field(None, min_length=1, max_length=200)
    latitude: Optional[float] = Field(None, ge=-90.0, le=90.0)
    longitude: Optional[float] = Field(None, ge=-180.0, le=180.0)
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    request_type: Optional[Literal["current", "forecast", "historical"]] = None

    @model_validator(mode="after")
    def validate_dates(self):
        if self.start_date and self.end_date and self.start_date > self.end_date:
            raise ValueError("start_date must not be after end_date.")
        return self


class WeatherRequestOut(BaseModel):
    id: UUID
    location_name: str
    country: Optional[str] = None
    state: Optional[str] = None
    latitude: float
    longitude: float
    start_date: date
    end_date: date
    request_type: str
    created_at: datetime
    updated_at: datetime
    records: List[WeatherRecordOut] = []

    model_config = {"from_attributes": True}
