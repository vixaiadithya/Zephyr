import csv
import io
import json
from datetime import date, datetime, timedelta, timezone
from types import SimpleNamespace
from uuid import UUID

import pytest

import app.services.export as export
from app.api.v1.endpoints import export_weather_records


CSV_COLUMNS = [
    "request_id",
    "location",
    "country",
    "latitude",
    "longitude",
    "start_date",
    "end_date",
    "recorded_at",
    "temperature_c",
    "weather_main",
    "weather_description",
    "data_source",
    "retrieved_at",
]
PDF_TITLE = "Zephyr Weather — Saved Records Export"


def _record(description="scattered clouds", index=0, weather_main="Clouds"):
    recorded_at = datetime(2026, 12, 14, 10, 15, tzinfo=timezone.utc) + timedelta(hours=index)
    return SimpleNamespace(
        recorded_at=recorded_at,
        temperature_c=12.5 + index,
        weather_main=weather_main,
        weather_description=description,
        data_source="openweather_current",
        retrieved_at=recorded_at + timedelta(minutes=1),
    )


def _request(
    request_number=1,
    location="Chennai",
    country="IN",
    latitude=13.08,
    longitude=80.27,
    records=None,
):
    return SimpleNamespace(
        id=UUID(int=request_number),
        location_name=location,
        country=country,
        latitude=latitude,
        longitude=longitude,
        start_date=date(2026, 12, 14),
        end_date=date(2026, 12, 14),
        records=[_record()] if records is None else records,
    )


def _record_canvas(monkeypatch):
    real_canvas = export.canvas.Canvas
    instances = []

    class RecordingCanvas:
        def __init__(self, buffer, pagesize):
            self._canvas = real_canvas(buffer, pagesize)
            self.pages = [[]]
            instances.append(self)

        def __getattr__(self, name):
            return getattr(self._canvas, name)

        def drawString(self, x, y, text):
            self.pages[-1].append((x, y, text))
            self._canvas.drawString(x, y, text)

        def showPage(self):
            self._canvas.showPage()
            self.pages.append([])

    monkeypatch.setattr(export.canvas, "Canvas", RecordingCanvas)
    return instances


def test_csv_quotes_and_preserves_special_field_values():
    location = "Paris, Île-de-France"
    weather_main = 'Rain, "showers"'
    description = 'Heavy "rain", near river\nsecond line ☔'
    request = _request(
        location=location,
        country="FR",
        latitude=48.8588897,
        longitude=2.3200410217200766,
        records=[_record(description=description, weather_main=weather_main)],
    )

    output = export.export_csv([request])
    reader = csv.DictReader(io.StringIO(output, newline=""))
    rows = list(reader)

    assert reader.fieldnames == CSV_COLUMNS
    assert len(rows) == 1
    assert rows[0] == {
        "request_id": str(request.id),
        "location": location,
        "country": "FR",
        "latitude": "48.8588897",
        "longitude": "2.3200410217200766",
        "start_date": "2026-12-14",
        "end_date": "2026-12-14",
        "recorded_at": "2026-12-14T10:15:00+00:00",
        "temperature_c": "12.5",
        "weather_main": weather_main,
        "weather_description": description,
        "data_source": "openweather_current",
        "retrieved_at": "2026-12-14T10:16:00+00:00",
    }
    assert '"Paris, Île-de-France"' in output
    assert '"Rain, ""showers"""' in output
    assert '"Heavy ""rain"", near river\nsecond line ☔"' in output


def test_csv_empty_and_null_optional_values_are_empty_cells():
    null_request = _request(request_number=1, country=None, records=[_record(None, weather_main=None)])
    empty_request = _request(request_number=2, country="", records=[_record("", weather_main="")])

    rows = list(csv.DictReader(io.StringIO(export.export_csv([null_request, empty_request]), newline="")))

    assert len(rows) == 2
    assert (rows[0]["country"], rows[0]["weather_main"], rows[0]["weather_description"]) == ("", "", "")
    assert (rows[1]["country"], rows[1]["weather_main"], rows[1]["weather_description"]) == ("", "", "")


def test_normal_csv_output_and_empty_export_headers_remain_unchanged():
    request = _request()
    expected = (
        "request_id,location,country,latitude,longitude,start_date,end_date,recorded_at,"
        "temperature_c,weather_main,weather_description,data_source,retrieved_at\r\n"
        "00000000-0000-0000-0000-000000000001,Chennai,IN,13.08,80.27,2026-12-14,2026-12-14,"
        "2026-12-14T10:15:00+00:00,12.5,Clouds,scattered clouds,openweather_current,"
        "2026-12-14T10:16:00+00:00\r\n"
    )

    assert export.export_csv([request]) == expected
    assert export.export_csv([]) == ",".join(CSV_COLUMNS) + "\r\n"


def test_pdf_single_page_keeps_weather_values_readable(monkeypatch):
    instances = _record_canvas(monkeypatch)
    request = _request(
        location="Paris",
        country="FR",
        latitude=48.8588897,
        longitude=2.3200410217200766,
        records=[_record(description="light rain")],
    )

    result = export.export_pdf([request])
    pages = instances[0].pages
    page_text = " ".join(text for _, _, text in pages[0])

    assert result.startswith(b"%PDF-")
    assert len(pages) == 1
    assert PDF_TITLE in page_text
    assert "48.86, 2.32" in page_text
    assert "2026-12-14..2026-12-14" in page_text
    assert "12.5°C light rain" in page_text


def test_pdf_large_exports_repeat_headings_and_keep_each_record_once(monkeypatch):
    instances = _record_canvas(monkeypatch)
    records = [_record(f"weather-record-{index:03d}", index) for index in range(240)]

    result = export.export_pdf([_request(records=records)])
    pages = instances[0].pages
    page_texts = [[text for _, _, text in page] for page in pages]
    all_text = [text for page in page_texts for text in page]

    assert result.startswith(b"%PDF-")
    assert len(pages) > 1
    assert all(page[0] == PDF_TITLE for page in page_texts)
    assert all(50 <= y < 792 for page in pages for _, y, _ in page)
    for index in range(240):
        marker = f"weather-record-{index:03d}"
        assert sum(marker in text for text in all_text) == 1


def test_pdf_wraps_long_locations_and_descriptions_without_truncating(monkeypatch):
    instances = _record_canvas(monkeypatch)
    location = "Northwestern " * 35 + "District"
    description = "Heavy rainfall with prolonged showers " * 35 + "LongDescriptionEndMarker"

    result = export.export_pdf([_request(location=location, records=[_record(description)])])
    pages = instances[0].pages
    page_text = " ".join(text for page in pages for _, _, text in page)

    assert result.startswith(b"%PDF-")
    assert " ".join(location.split()) in page_text
    assert " ".join(description.split()) in page_text
    assert "LongDescriptionEndMarker" in page_text


@pytest.mark.parametrize(
    ("format", "media_type"),
    [
        ("json", "application/json"),
        ("csv", "text/csv"),
        ("pdf", "application/pdf"),
    ],
)
@pytest.mark.parametrize("request_id", [None, UUID(int=1)], ids=["all", "individual"])
def test_export_endpoint_supports_each_format_for_all_or_one_request(
    format, media_type, request_id, monkeypatch
):
    requests = [
        _request(request_number=1, location="Chennai", records=[_record("Chennai weather")]),
        _request(request_number=2, location="Austin", country="US", records=[_record("Austin weather")]),
    ]

    class Query:
        def __init__(self, items):
            self.items = items

        def options(self, *_):
            return self

        def filter(self, criterion):
            target_id = criterion.right.value
            self.items = [item for item in self.items if item.id == target_id]
            return self

        def order_by(self, *_):
            return self

        def all(self):
            return self.items

    class Database:
        def query(self, _):
            return Query(requests)

    instances = _record_canvas(monkeypatch) if format == "pdf" else []
    response = export_weather_records(format=format, request_id=request_id, db=Database())

    assert response.status_code == 200
    assert response.media_type == media_type
    if format == "json":
        rows = json.loads(response.body)
        expected_ids = [str(request_id)] if request_id else [str(request.id) for request in requests]
        assert [row["request_id"] for row in rows] == expected_ids
    elif format == "csv":
        rows = list(csv.DictReader(io.StringIO(response.body.decode(), newline="")))
        expected_ids = [str(request_id)] if request_id else [str(request.id) for request in requests]
        assert [row["request_id"] for row in rows] == expected_ids
    else:
        assert response.body.startswith(b"%PDF-")
        page_text = " ".join(
            text
            for page in instances[0].pages
            for _, _, text in page
        )
        assert "Chennai" in page_text
        assert ("Austin" in page_text) is (request_id is None)
