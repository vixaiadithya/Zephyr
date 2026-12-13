from datetime import date, datetime, timedelta, timezone
from typing import List, Literal, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session, joinedload
from app.db.database import get_db
from app.models.weather import WeatherRecord, WeatherRequest
from app.schemas.weather import (
    CurrentWeatherResponse,
    ForecastResponse,
    LocationCandidate,
    WeatherRequestCreate,
    WeatherRequestOut,
    WeatherRequestUpdate,
)
from app.services.export import export_csv, export_json, export_pdf
from app.services.openweather import OpenWeatherError, OpenWeatherService

router = APIRouter()
ow_service = OpenWeatherService()


@router.get("/locations/search", response_model=List[LocationCandidate])
async def search_locations(
    q: Optional[str] = Query(None, min_length=1),
    zip_code: Optional[str] = Query(None, alias="zip"),
    lat: Optional[float] = Query(None, ge=-90.0, le=90.0),
    lon: Optional[float] = Query(None, ge=-180.0, le=180.0),
    limit: int = Query(5, ge=1, le=10),
):
    return await ow_service.search_locations(q=q, zip_code=zip_code, lat=lat, lon=lon, limit=limit)


@router.get("/weather/current", response_model=CurrentWeatherResponse)
async def get_current_weather(
    lat: float = Query(..., ge=-90.0, le=90.0),
    lon: float = Query(..., ge=-180.0, le=180.0),
):
    return await ow_service.get_current_weather(lat=lat, lon=lon)


@router.get("/weather/forecast", response_model=ForecastResponse)
async def get_forecast(
    lat: float = Query(..., ge=-90.0, le=90.0),
    lon: float = Query(..., ge=-180.0, le=180.0),
):
    return await ow_service.get_forecast(lat=lat, lon=lon)


@router.get("/weather/history")
async def get_historical_weather(
    lat: float = Query(..., ge=-90.0, le=90.0),
    lon: float = Query(..., ge=-180.0, le=180.0),
    target_date: date = Query(..., description="YYYY-MM-DD"),
):
    dt_unix = int(datetime.combine(target_date, datetime.min.time(), tzinfo=timezone.utc).timestamp())
    return await ow_service.get_historical_weather(lat=lat, lon=lon, dt_unix=dt_unix)


@router.post("/weather/requests", response_model=WeatherRequestOut, status_code=status.HTTP_201_CREATED)
async def create_weather_request(
    payload: WeatherRequestCreate,
    db: Session = Depends(get_db),
):
    # Confirm location via OpenWeather Geocoding
    candidates = await ow_service.search_locations(lat=payload.latitude, lon=payload.longitude, limit=1)
    confirmed = candidates[0]

    today = datetime.now(timezone.utc).date()
    if payload.request_type == "forecast" and payload.end_date > today + timedelta(days=5):
        raise OpenWeatherError(
            status.HTTP_400_BAD_REQUEST,
            "DATE_OUT_OF_RANGE",
            "OpenWeather 5-day forecast only covers up to 5 days ahead.",
        )

    db_req = WeatherRequest(
        location_name=payload.location_name or confirmed.name,
        country=confirmed.country,
        state=confirmed.state,
        latitude=confirmed.lat,
        longitude=confirmed.lon,
        start_date=payload.start_date,
        end_date=payload.end_date,
        request_type=payload.request_type,
    )
    db.add(db_req)
    db.flush()

    if payload.request_type == "current":
        current = await ow_service.get_current_weather(lat=confirmed.lat, lon=confirmed.lon)
        db.add(
            WeatherRecord(
                request_id=db_req.id,
                recorded_at=current.recorded_at,
                temperature_c=current.temperature_c,
                feels_like_c=current.feels_like_c,
                temp_min_c=current.temp_min_c,
                temp_max_c=current.temp_max_c,
                humidity=current.humidity,
                pressure_hpa=current.pressure_hpa,
                wind_speed_ms=current.wind_speed_ms,
                wind_deg=current.wind_deg,
                visibility_m=current.visibility_m,
                clouds_pct=current.clouds_pct,
                weather_main=current.weather_main,
                weather_description=current.weather_description,
                weather_icon=current.weather_icon,
                sunrise=current.sunrise,
                sunset=current.sunset,
                data_source="openweather_current",
            )
        )
    elif payload.request_type == "forecast":
        forecast = await ow_service.get_forecast(lat=confirmed.lat, lon=confirmed.lon)
        for day in forecast.days:
            if payload.start_date <= day.date <= payload.end_date:
                for entry in day.entries:
                    db.add(
                        WeatherRecord(
                            request_id=db_req.id,
                            recorded_at=entry.recorded_at,
                            temperature_c=entry.temperature_c,
                            feels_like_c=entry.feels_like_c,
                            temp_min_c=entry.temp_min_c,
                            temp_max_c=entry.temp_max_c,
                            humidity=entry.humidity,
                            pressure_hpa=entry.pressure_hpa,
                            wind_speed_ms=entry.wind_speed_ms,
                            wind_deg=entry.wind_deg,
                            clouds_pct=entry.clouds_pct,
                            weather_main=entry.weather_main,
                            weather_description=entry.weather_description,
                            weather_icon=entry.weather_icon,
                            data_source="openweather_forecast",
                        )
                    )
    else:
        dt_unix = int(
            datetime.combine(payload.start_date, datetime.min.time(), tzinfo=timezone.utc).timestamp()
        )
        hist = await ow_service.get_historical_weather(lat=confirmed.lat, lon=confirmed.lon, dt_unix=dt_unix)
        for item in hist.get("data", []):
            weather = (item.get("weather") or [{}])[0]
            db.add(
                WeatherRecord(
                    request_id=db_req.id,
                    recorded_at=datetime.fromtimestamp(item["dt"], tz=timezone.utc),
                    temperature_c=item["temp"],
                    feels_like_c=item.get("feels_like"),
                    humidity=item.get("humidity"),
                    pressure_hpa=item.get("pressure"),
                    wind_speed_ms=item.get("wind_speed"),
                    wind_deg=item.get("wind_deg"),
                    clouds_pct=item.get("clouds"),
                    weather_main=weather.get("main"),
                    weather_description=weather.get("description"),
                    weather_icon=weather.get("icon"),
                    data_source="openweather_history",
                )
            )

    db.commit()
    db.refresh(db_req)
    return db_req


@router.get("/weather/requests", response_model=List[WeatherRequestOut])
def list_weather_requests(db: Session = Depends(get_db)):
    return (
        db.query(WeatherRequest)
        .options(joinedload(WeatherRequest.records))
        .order_by(WeatherRequest.created_at.desc())
        .all()
    )


@router.get("/weather/requests/{request_id}", response_model=WeatherRequestOut)
def get_weather_request(request_id: UUID, db: Session = Depends(get_db)):
    req = (
        db.query(WeatherRequest)
        .options(joinedload(WeatherRequest.records))
        .filter(WeatherRequest.id == request_id)
        .first()
    )
    if not req:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Weather request not found.")
    return req


@router.put("/weather/requests/{request_id}", response_model=WeatherRequestOut)
async def update_weather_request(
    request_id: UUID,
    payload: WeatherRequestUpdate,
    db: Session = Depends(get_db),
):
    req = db.query(WeatherRequest).filter(WeatherRequest.id == request_id).first()
    if not req:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Weather request not found.")

    if payload.location_name is not None:
        req.location_name = payload.location_name
    if payload.latitude is not None:
        req.latitude = payload.latitude
    if payload.longitude is not None:
        req.longitude = payload.longitude
    if payload.start_date is not None:
        req.start_date = payload.start_date
    if payload.end_date is not None:
        req.end_date = payload.end_date
    if payload.request_type is not None:
        req.request_type = payload.request_type

    if req.start_date > req.end_date:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="start_date must not be after end_date.",
        )

    # Refresh weather data if current
    if req.request_type == "current":
        current = await ow_service.get_current_weather(lat=req.latitude, lon=req.longitude)
        db.query(WeatherRecord).filter(WeatherRecord.request_id == req.id).delete()
        db.add(
            WeatherRecord(
                request_id=req.id,
                recorded_at=current.recorded_at,
                temperature_c=current.temperature_c,
                feels_like_c=current.feels_like_c,
                temp_min_c=current.temp_min_c,
                temp_max_c=current.temp_max_c,
                humidity=current.humidity,
                pressure_hpa=current.pressure_hpa,
                wind_speed_ms=current.wind_speed_ms,
                wind_deg=current.wind_deg,
                visibility_m=current.visibility_m,
                clouds_pct=current.clouds_pct,
                weather_main=current.weather_main,
                weather_description=current.weather_description,
                weather_icon=current.weather_icon,
                sunrise=current.sunrise,
                sunset=current.sunset,
                data_source="openweather_current",
            )
        )

    db.commit()
    db.refresh(req)
    return req


@router.delete("/weather/requests/{request_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_weather_request(request_id: UUID, db: Session = Depends(get_db)):
    req = db.query(WeatherRequest).filter(WeatherRequest.id == request_id).first()
    if not req:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Weather request not found.")
    db.delete(req)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/weather/export")
def export_weather_records(
    format: Literal["json", "csv", "pdf"] = Query("json"),
    request_id: Optional[UUID] = Query(None),
    db: Session = Depends(get_db),
):
    query = db.query(WeatherRequest).options(joinedload(WeatherRequest.records))
    if request_id:
        query = query.filter(WeatherRequest.id == request_id)
    requests = query.order_by(WeatherRequest.created_at.desc()).all()

    if format == "json":
        return Response(
            content=export_json(requests),
            media_type="application/json",
            headers={"Content-Disposition": 'attachment; filename="zephyr-weather.json"'},
        )
    if format == "csv":
        return Response(
            content=export_csv(requests),
            media_type="text/csv",
            headers={"Content-Disposition": 'attachment; filename="zephyr-weather.csv"'},
        )
    return Response(
        content=export_pdf(requests),
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="zephyr-weather.pdf"'},
    )
