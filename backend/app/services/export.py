import csv
import io
import json
from typing import List
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas
from app.models.weather import WeatherRequest


def _flatten_requests(requests: List[WeatherRequest]) -> List[dict]:
    rows = []
    for req in requests:
        for rec in req.records:
            rows.append(
                {
                    "request_id": str(req.id),
                    "location": req.location_name,
                    "country": req.country or "",
                    "latitude": req.latitude,
                    "longitude": req.longitude,
                    "start_date": req.start_date.isoformat(),
                    "end_date": req.end_date.isoformat(),
                    "recorded_at": rec.recorded_at.isoformat(),
                    "temperature_c": rec.temperature_c,
                    "weather_main": rec.weather_main or "",
                    "weather_description": rec.weather_description or "",
                    "data_source": rec.data_source,
                    "retrieved_at": rec.retrieved_at.isoformat(),
                }
            )
    return rows


def export_json(requests: List[WeatherRequest]) -> str:
    return json.dumps(_flatten_requests(requests), indent=2)


def export_csv(requests: List[WeatherRequest]) -> str:
    rows = _flatten_requests(requests)
    output = io.StringIO()
    fieldnames = [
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
    writer = csv.DictWriter(output, fieldnames=fieldnames)
    writer.writeheader()
    writer.writerows(rows)
    return output.getvalue()


def export_pdf(requests: List[WeatherRequest]) -> bytes:
    rows = _flatten_requests(requests)
    buffer = io.BytesIO()
    pdf = canvas.Canvas(buffer, pagesize=letter)
    width, height = letter
    y = height - 50

    pdf.setFont("Helvetica-Bold", 14)
    pdf.drawString(40, y, "Zephyr Weather — Saved Records Export")
    y -= 25

    pdf.setFont("Helvetica", 9)
    if not rows:
        pdf.drawString(40, y, "No saved weather records found.")
    else:
        for row in rows:
            if y < 60:
                pdf.showPage()
                pdf.setFont("Helvetica", 9)
                y = height - 50
            line = (
                f"{row['location']} ({row['latitude']:.2f}, {row['longitude']:.2f}) | "
                f"{row['start_date']}..{row['end_date']} | "
                f"{row['temperature_c']}°C {row['weather_description']} | "
                f"src: {row['data_source']}"
            )
            pdf.drawString(40, y, line[:110])
            y -= 15

    pdf.save()
    buffer.seek(0)
    return buffer.read()
