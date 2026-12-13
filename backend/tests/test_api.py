import asyncio
from datetime import date, datetime, timezone
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.schemas.weather import WeatherRequestCreate
from app.services.openweather import OpenWeatherService

client = TestClient(app)


def test_health_endpoint():
    res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["service"] == "Zephyr Weather API"


def test_invalid_coordinates_rejected():
    res = client.get("/api/v1/weather/current?lat=120&lon=10")
    assert res.status_code == 422


def test_date_range_validation():
    with pytest.raises(ValueError):
        WeatherRequestCreate(
            location_name="London",
            latitude=51.5074,
            longitude=-0.1278,
            start_date=date(2026, 12, 15),
            end_date=date(2026, 12, 10),
        )


def _make_forecast_payload(tz_offset_sec: int, entries: list) -> dict:
    return {
        "city": {
            "name": "TestCity",
            "country": "IN",
            "coord": {"lat": 13.08, "lon": 80.27},
            "timezone": tz_offset_sec,
        },
        "list": entries,
    }


def test_forecast_timezone_grouping_and_pop(monkeypatch):
    # TEST A, B, C, D: Chennai (UTC+05:30 = 19800s)
    # 2026-12-10 21:00 UTC -> 2026-12-11 02:30 IST (Dec 11)
    # 2026-12-11 00:00 UTC -> 2026-12-11 05:30 IST (Dec 11)
    ts_21_utc = int(datetime(2026, 12, 10, 21, 0, tzinfo=timezone.utc).timestamp())
    ts_00_utc = int(datetime(2026, 12, 11, 0, 0, tzinfo=timezone.utc).timestamp())

    payload = _make_forecast_payload(
        19800,
        [
            {"dt": ts_21_utc, "main": {"temp": 24.0, "temp_min": 23.0, "temp_max": 25.0}, "pop": 0.4},
            {"dt": ts_00_utc, "main": {"temp": 26.0, "temp_min": 25.0, "temp_max": 28.0}},
        ],
    )

    svc = OpenWeatherService()

    async def fake_get_json(url, params):
        return payload

    monkeypatch.setattr(svc, "_get_json", fake_get_json)
    res = asyncio.run(svc.get_forecast(13.08, 80.27))

    assert len(res.days) == 1
    assert res.days[0].date == date(2026, 12, 11)
    assert res.days[0].entries[0].recorded_at.hour == 2
    assert res.days[0].entries[0].recorded_at.minute == 30
    assert res.days[0].temp_min_c == 23.0
    assert res.days[0].temp_max_c == 28.0
    # TEST F: pop preserved where present (40%), None where absent
    assert res.days[0].entries[0].pop_pct == 40
    assert res.days[0].entries[1].pop_pct is None
    assert res.days[0].pop_pct == 40


def test_forecast_other_timezone_and_missing_pop(monkeypatch):
    # TEST E & F: New York (UTC-05:00 = -18000s)
    # 2026-12-11 02:00 UTC -> 2026-12-10 21:00 EST (Dec 10)
    ts_02_utc = int(datetime(2026, 12, 11, 2, 0, tzinfo=timezone.utc).timestamp())
    payload = _make_forecast_payload(
        -18000,
        [{"dt": ts_02_utc, "main": {"temp": 5.0}}],
    )

    svc = OpenWeatherService()

    async def fake_get_json(url, params):
        return payload

    monkeypatch.setattr(svc, "_get_json", fake_get_json)
    res = asyncio.run(svc.get_forecast(40.71, -74.00))

    assert len(res.days) == 1
    assert res.days[0].date == date(2026, 12, 10)
    assert res.days[0].pop_pct is None
