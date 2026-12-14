const forecastTime = new Intl.DateTimeFormat(undefined, {
  timeZone: "UTC",
  weekday: "short",
  hour: "2-digit",
  minute: "2-digit",
});

export function formatForecastTime(iso) {
  // FastAPI already serialized the destination's wall time. Keep those fields in every browser zone.
  return forecastTime.format(new Date(`${iso.slice(0, 16)}Z`));
}

export function forecastOffset(iso) {
  if (iso?.endsWith("Z")) return 0;
  const match = iso?.match(/([+-])(\d{2}):(\d{2})$/);
  if (!match) return null;
  const minutes = Number(match[2]) * 60 + Number(match[3]);
  return match[1] === "-" ? -minutes : minutes;
}

export function formatObservationTime(iso, offsetMinutes, includeDate = false) {
  if (!iso) return "—";
  const time = new Date(Date.parse(iso) + (offsetMinutes ?? 0) * 60000);
  return time.toLocaleString(undefined, {
    timeZone: "UTC",
    ...(includeDate && { dateStyle: "medium" }),
    timeStyle: "short",
  });
}
