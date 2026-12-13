from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional
import httpx
from fastapi import HTTPException, status
from app.core.config import get_settings
from app.schemas.weather import (
    CurrentWeatherResponse,
    DailyForecastSummary,
    ForecastEntry,
    ForecastResponse,
    LocationCandidate,
)


class OpenWeatherError(HTTPException):
    """Structured HTTP exception for OpenWeather API failures."""

    def __init__(self, status_code: int, error_code: str, message: str):
        super().__init__(
            status_code=status_code,
            detail={"error_code": error_code, "message": message},
        )


class OpenWeatherService:
    """Dedicated service layer for all OpenWeather API communications."""

    GEO_DIRECT_URL = "https://api.openweathermap.org/geo/1.0/direct"
    GEO_ZIP_URL = "https://api.openweathermap.org/geo/1.0/zip"
    GEO_REVERSE_URL = "https://api.openweathermap.org/geo/1.0/reverse"
    CURRENT_URL = "https://api.openweathermap.org/data/2.5/weather"
    FORECAST_URL = "https://api.openweathermap.org/data/2.5/forecast"
    HISTORY_URL = "https://history.openweathermap.org/data/3.0/history/timemachine"

    def __init__(self):
        self.settings = get_settings()

    def _require_api_key(self) -> str:
        key = (self.settings.OPENWEATHER_API_KEY or "").strip()
        if not key or key == "your_openweather_api_key_here":
            raise OpenWeatherError(
                status.HTTP_503_SERVICE_UNAVAILABLE,
                "MISSING_API_KEY",
                "OpenWeather API key is not configured on the backend.",
            )
        return key

    async def _get_json(self, url: str, params: Dict[str, Any]) -> Any:
        api_key = self._require_api_key()
        query_params = {**params, "appid": api_key}
        try:
            async with httpx.AsyncClient(timeout=self.settings.OPENWEATHER_TIMEOUT_SECONDS) as client:
                response = await client.get(url, params=query_params)
        except httpx.TimeoutException:
            raise OpenWeatherError(
                status.HTTP_504_GATEWAY_TIMEOUT,
                "UPSTREAM_TIMEOUT",
                "OpenWeather API request timed out.",
            )
        except httpx.RequestError as exc:
            raise OpenWeatherError(
                status.HTTP_502_BAD_GATEWAY,
                "UPSTREAM_UNAVAILABLE",
                f"Unable to reach OpenWeather API: {exc}",
            )

        if response.status_code == 401:
            raise OpenWeatherError(
                status.HTTP_401_UNAUTHORIZED,
                "INVALID_API_KEY",
                "OpenWeather rejected the configured API key.",
            )
        if response.status_code == 403:
            raise OpenWeatherError(
                status.HTTP_403_FORBIDDEN,
                "SUBSCRIPTION_RESTRICTED",
                "Your OpenWeather subscription does not permit access to this endpoint.",
            )
        if response.status_code == 404:
            raise OpenWeatherError(
                status.HTTP_404_NOT_FOUND,
                "LOCATION_NOT_FOUND",
                "Requested location was not found by OpenWeather.",
            )
        if response.status_code == 429:
            raise OpenWeatherError(
                status.HTTP_429_TOO_MANY_REQUESTS,
                "RATE_LIMIT_EXCEEDED",
                "OpenWeather API rate limit exceeded. Please try again shortly.",
            )
        if response.status_code >= 500:
            raise OpenWeatherError(
                status.HTTP_502_BAD_GATEWAY,
                "UPSTREAM_SERVER_ERROR",
                "OpenWeather server returned an error.",
            )
        if response.status_code != 200:
            raise OpenWeatherError(
                status.HTTP_502_BAD_GATEWAY,
                "UPSTREAM_ERROR",
                f"Unexpected OpenWeather response ({response.status_code}).",
            )

        data = response.json()
        if data is None or data == [] or data == {}:
            raise OpenWeatherError(
                status.HTTP_404_NOT_FOUND,
                "EMPTY_RESPONSE",
                "OpenWeather returned no matching data.",
            )
        return data

    async def search_locations(
        self,
        q: Optional[str] = None,
        zip_code: Optional[str] = None,
        lat: Optional[float] = None,
        lon: Optional[float] = None,
        limit: int = 5,
    ) -> List[LocationCandidate]:
        if zip_code:
            data = await self._get_json(self.GEO_ZIP_URL, {"zip": zip_code})
            return [
                LocationCandidate(
                    name=data.get("name", zip_code),
                    lat=data["lat"],
                    lon=data["lon"],
                    country=data.get("country"),
                )
            ]

        if lat is not None and lon is not None:
            data = await self._get_json(self.GEO_REVERSE_URL, {"lat": lat, "lon": lon, "limit": limit})
            return [
                LocationCandidate(
                    name=item["name"],
                    lat=item["lat"],
                    lon=item["lon"],
                    country=item.get("country"),
                    state=item.get("state"),
                )
                for item in data
            ]

        if q:
            data = await self._get_json(self.GEO_DIRECT_URL, {"q": q, "limit": limit})
            return [
                LocationCandidate(
                    name=item["name"],
                    lat=item["lat"],
                    lon=item["lon"],
                    country=item.get("country"),
                    state=item.get("state"),
                )
                for item in data
            ]

        raise OpenWeatherError(
            status.HTTP_400_BAD_REQUEST,
            "INVALID_SEARCH_PARAMS",
            "Provide either 'q', 'zip', or both 'lat' and 'lon'.",
        )

    async def get_current_weather(self, lat: float, lon: float) -> CurrentWeatherResponse:
        data = await self._get_json(self.CURRENT_URL, {"lat": lat, "lon": lon, "units": "metric"})
        main = data.get("main", {})
        wind = data.get("wind", {})
        clouds = data.get("clouds", {})
        sys_info = data.get("sys", {})
        weather = (data.get("weather") or [{}])[0]

        return CurrentWeatherResponse(
            location_name=data.get("name") or f"{lat:.2f}, {lon:.2f}",
            country=sys_info.get("country"),
            lat=data.get("coord", {}).get("lat", lat),
            lon=data.get("coord", {}).get("lon", lon),
            recorded_at=datetime.fromtimestamp(data["dt"], tz=timezone.utc),
            temperature_c=main["temp"],
            feels_like_c=main.get("feels_like"),
            temp_min_c=main.get("temp_min"),
            temp_max_c=main.get("temp_max"),
            humidity=main.get("humidity"),
            pressure_hpa=main.get("pressure"),
            wind_speed_ms=wind.get("speed"),
            wind_deg=wind.get("deg"),
            visibility_m=data.get("visibility"),
            clouds_pct=clouds.get("all"),
            weather_main=weather.get("main"),
            weather_description=weather.get("description"),
            weather_icon=weather.get("icon"),
            sunrise=(
                datetime.fromtimestamp(sys_info["sunrise"], tz=timezone.utc)
                if sys_info.get("sunrise")
                else None
            ),
            sunset=(
                datetime.fromtimestamp(sys_info["sunset"], tz=timezone.utc)
                if sys_info.get("sunset")
                else None
            ),
        )

    async def get_forecast(self, lat: float, lon: float) -> ForecastResponse:
        data = await self._get_json(self.FORECAST_URL, {"lat": lat, "lon": lon, "units": "metric"})
        city = data.get("city", {})
        tz_offset_sec = city.get("timezone", 0) or 0
        local_tz = timezone(timedelta(seconds=tz_offset_sec))
        grouped: Dict[Any, List[ForecastEntry]] = defaultdict(list)

        for item in data.get("list", []):
            local_dt = datetime.fromtimestamp(item["dt"], tz=timezone.utc).astimezone(local_tz)
            main = item.get("main", {})
            wind = item.get("wind", {})
            clouds = item.get("clouds", {})
            weather = (item.get("weather") or [{}])[0]
            raw_pop = item.get("pop")
            pop_pct = round(raw_pop * 100) if raw_pop is not None else None
            entry = ForecastEntry(
                recorded_at=local_dt,
                temperature_c=main["temp"],
                feels_like_c=main.get("feels_like"),
                temp_min_c=main.get("temp_min"),
                temp_max_c=main.get("temp_max"),
                humidity=main.get("humidity"),
                pressure_hpa=main.get("pressure"),
                wind_speed_ms=wind.get("speed"),
                wind_deg=wind.get("deg"),
                clouds_pct=clouds.get("all"),
                weather_main=weather.get("main"),
                weather_description=weather.get("description"),
                weather_icon=weather.get("icon"),
                pop_pct=pop_pct,
            )
            grouped[local_dt.date()].append(entry)

        days: List[DailyForecastSummary] = []
        for day_date in sorted(grouped.keys())[:5]:
            entries = grouped[day_date]
            mins = [e.temp_min_c if e.temp_min_c is not None else e.temperature_c for e in entries]
            maxs = [e.temp_max_c if e.temp_max_c is not None else e.temperature_c for e in entries]
            humidities = [e.humidity for e in entries if e.humidity is not None]
            pops = [e.pop_pct for e in entries if e.pop_pct is not None]
            mid_entry = entries[len(entries) // 2]
            days.append(
                DailyForecastSummary(
                    date=day_date,
                    temp_min_c=min(mins),
                    temp_max_c=max(maxs),
                    avg_humidity=round(sum(humidities) / len(humidities)) if humidities else None,
                    pop_pct=max(pops) if pops else None,
                    weather_main=mid_entry.weather_main,
                    weather_description=mid_entry.weather_description,
                    weather_icon=mid_entry.weather_icon,
                    entries=entries,
                )
            )

        return ForecastResponse(
            location_name=city.get("name") or f"{lat:.2f}, {lon:.2f}",
            country=city.get("country"),
            lat=city.get("coord", {}).get("lat", lat),
            lon=city.get("coord", {}).get("lon", lon),
            days=days,
        )

    async def get_historical_weather(self, lat: float, lon: float, dt_unix: int) -> Dict[str, Any]:
        return await self._get_json(
            self.HISTORY_URL,
            {"lat": lat, "lon": lon, "dt": dt_unix, "units": "metric"},
        )
