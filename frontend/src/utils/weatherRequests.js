// Saved timestamps may have been normalized by PostgreSQL. Never apply today's forecast offset.
export function storedTime(iso) {
  const zone = iso.match(/(Z|[+-]\d{2}:\d{2})$/)?.[0];
  const suffix = !zone ? "zone unknown" : zone === "Z" || zone === "+00:00" ? "UTC" : `UTC${zone}`;
  return `${iso.slice(0, 10)} · ${iso.slice(11, 19)} ${suffix}`;
}

export function filterRequests(rows, { search, type, date, order }) {
  const query = search.trim().toLowerCase();
  return rows.filter((row) => {
    const location = [row.location_name, row.state, row.country].filter(Boolean).join(", ");
    return location.toLowerCase().includes(query) &&
      (!type || row.request_type === type) &&
      (!date || (row.start_date <= date && date <= row.end_date));
  }).sort((a, b) => {
    const difference = Date.parse(a.created_at) - Date.parse(b.created_at);
    return order === "oldest" ? difference : -difference;
  });
}

export function utcDate(daysAhead = 0) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + daysAhead);
  return date.toISOString().slice(0, 10);
}

export function availableForecastDates(forecast) {
  // The API groups by destination date but also enforces a UTC upper bound.
  const limit = utcDate(5);
  return (forecast?.days ?? [])
    .filter((day) => day.entries.length && day.date <= limit)
    .map((day) => day.date);
}

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(value);
}

export function validateRequestDates(type, start, end, forecastDates) {
  if (type === "forecast" && !forecastDates.length) {
    return "Wait for an available forecast before saving a forecast request.";
  }
  if (!validDate(start) || !validDate(end)) return "Enter a valid date.";
  if (start > end) return "Start date must not be after end date.";
  if (type === "current" && (start !== utcDate() || end !== start)) {
    return "Current weather is only available for today (UTC).";
  }
  if (type === "historical" && (start !== end || start > utcDate())) {
    return "Choose a single historical date no later than today (UTC).";
  }
  if (type === "forecast" && (!forecastDates.includes(start) || !forecastDates.includes(end))) {
    return "Choose dates within the available forecast for this location.";
  }
  return "";
}

export function describeRecords({ records, request_type, start_date, end_date }) {
  const range = start_date === end_date ? start_date : `${start_date} → ${end_date}`;
  if (!records?.length) return `${range} · No records`;
  if (request_type === "forecast") {
    return `${range} · ${records.length} forecast ${records.length === 1 ? "entry" : "entries"}`;
  }

  const latest = records.reduce((a, b) => Date.parse(b.recorded_at) > Date.parse(a.recorded_at) ? b : a);
  const time = storedTime(latest.recorded_at);
  const condition = latest.weather_description ? ` (${latest.weather_description})` : "";
  return `Observed ${time} · ${Math.round(latest.temperature_c)}°C${condition}`;
}
