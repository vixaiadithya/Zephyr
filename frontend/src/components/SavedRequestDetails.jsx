import { memo, useEffect, useState } from "react";
import { api } from "../api/client";
import { storedTime } from "../utils/weatherRequests";
import Alert from "./Alert";
import ExportControls from "./ExportControls";

const measurements = [
  ["Feels like", "feels_like_c", "°C"],
  ["Low", "temp_min_c", "°C"],
  ["High", "temp_max_c", "°C"],
  ["Humidity", "humidity", "%"],
  ["Wind", "wind_speed_ms", " m/s"],
  ["Wind from", "wind_deg", "°"],
  ["Pressure", "pressure_hpa", " hPa"],
  ["Visibility", "visibility_m", " m"],
  ["Cloud cover", "clouds_pct", "%"],
];

const StoredReading = memo(function StoredReading({ record, forecast, expanded }) {
  return (
    <details open={expanded} className="rounded-control border border-divider bg-surface px-2 sm:px-3">
      <summary className="min-h-control cursor-pointer py-3 text-label font-medium">
        <time dateTime={record.recorded_at}>{storedTime(record.recorded_at)}</time>
        <span className="block font-bold sm:ml-2 sm:inline">{record.temperature_c}°C</span>
        <span className="text-secondary sm:ml-2">{record.weather_description || record.weather_main}</span>
      </summary>
      <dl className="grid grid-cols-2 gap-2 sm:gap-3 border-t border-divider py-3 sm:grid-cols-3 lg:grid-cols-5">
        {measurements.map(([label, key, unit]) => (
          <div key={key}>
            <dt className="text-label text-muted">{label}</dt>
            <dd className="text-sm font-semibold">
              {record[key] == null ? "Unavailable" : `${record[key]}${unit}`}
            </dd>
          </div>
        ))}
      </dl>
      <div className="space-y-1 pb-3 text-label text-muted">
        {record.sunrise && <p>Sunrise {storedTime(record.sunrise)}</p>}
        {record.sunset && <p>Sunset {storedTime(record.sunset)}</p>}
        <p>{forecast ? "Forecast" : "Observation"} ID · {record.id}</p>
        <p>{record.data_source} · Retrieved {storedTime(record.retrieved_at)}</p>
      </div>
    </details>
  );
});

export default function SavedRequestDetails({ request, busy, onRename }) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    api.getRequest(request.id, signal).then((data) => {
      if (signal.aborted) return;
      const records = [...data.records].sort((a, b) => Date.parse(a.recorded_at) - Date.parse(b.recorded_at));
      setResult({ request, data: { ...data, records } });
    }).catch((err) => {
      if (!signal.aborted) setResult({ request, error: err.message });
    });
    return () => controller.abort();
  }, [request, attempt]);

  if (result?.request !== request) return <p role="status">Loading stored readings…</p>;
  if (result.error) {
    return (
      <Alert onRetry={() => {
        setResult(null);
        setAttempt(attempt + 1);
      }}>{result.error}</Alert>
    );
  }

  const saved = result.data;
  const forecast = saved.request_type === "forecast";
  const { records } = saved;

  async function rename(event) {
    event.preventDefault();
    const name = event.currentTarget.elements.label.value.trim();
    if (!name) return;
    const unchanged = name === saved.location_name;
    if (unchanged || await onRename(saved, name)) setEditing(false);
  }

  return (
    <div className="tile space-y-3 p-2 text-sm sm:space-y-4 sm:p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h4 className="font-bold">{saved.location_name}</h4>
          <p className="text-label text-secondary">{[saved.state, saved.country].filter(Boolean).join(", ")} · {saved.latitude}, {saved.longitude}</p>
          <p className="text-label text-muted">Request ID · {saved.id}</p>
        </div>
        <ExportControls request={saved} disabled={busy || !records.length} />
      </div>

      {["forecast", "historical"].includes(saved.request_type) && (
        editing ? (
          <form className="flex flex-wrap items-end gap-2" onSubmit={rename}>
            <label className="min-w-0 grow basis-full sm:basis-48">
              <span className="field-label">Location label</span>
              <input name="label" autoFocus enterKeyHint="done" required pattern=".*\S.*" maxLength={200} defaultValue={saved.location_name} className="field" />
            </label>
            <button className="btn btn-primary grow sm:grow-0" disabled={busy}>Save label</button>
            <button className="btn grow sm:grow-0" type="button" disabled={busy} onClick={() => setEditing(false)}>Cancel</button>
          </form>
        ) : (
          <button type="button" className="btn" disabled={busy} onClick={() => setEditing(true)}>Edit location label</button>
        )
      )}

      <div className="space-y-2">
        <h4 className="font-semibold">
          {forecast ? "Stored forecast entries" : saved.request_type === "historical" ? "Historical observations" : "Stored observations"}
        </h4>
        {forecast && <p className="text-label text-secondary">Request dates follow the destination. Entry times use the offset returned by storage.</p>}
        {!records.length && <p>No measurements were stored with this request.</p>}
        <div className="max-h-[60dvh] space-y-2 overflow-y-auto p-1 tabular-nums sm:max-h-96">
          {records.map((record) => (
            <StoredReading key={record.id} record={record} forecast={forecast} expanded={records.length === 1} />
          ))}
        </div>
      </div>
    </div>
  );
}
