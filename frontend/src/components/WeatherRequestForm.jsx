import { useEffect, useRef, useState } from "react";
import { Calendar, Plus } from "lucide-react";
import Alert from "./Alert";
import { api } from "../api/client";
import { availableForecastDates, utcDate, validateRequestDates } from "../utils/weatherRequests";

export default function WeatherRequestForm({ selectedLocation, forecast, busy, onCreate }) {
  const [requestType, setRequestType] = useState("current");
  const [start, setStart] = useState(null);
  const [end, setEnd] = useState(null);
  const [pending, setPending] = useState(null);
  const [error, setError] = useState("");
  const [historyCount, setHistoryCount] = useState(null);
  const history = useRef(null);

  useEffect(() => () => history.current?.abort(), []);

  const today = utcDate();
  const forecastDates = availableForecastDates(forecast);
  const isForecast = requestType === "forecast";
  const startDate = start ?? (isForecast ? forecastDates[0] ?? "" : today);
  const endDate = isForecast ? end ?? startDate : startDate;
  const invalidRange = isForecast && Boolean(endDate) && endDate < startDate;

  function clearFeedback() {
    setError("");
    setHistoryCount(null);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (pending || busy) return;
    clearFeedback();
    if (!selectedLocation) {
      setError("Select a location first.");
      return;
    }
    const dateError = validateRequestDates(requestType, startDate, endDate, forecastDates);
    if (dateError) {
      setError(dateError);
      return;
    }
    const checkHistory = e.nativeEvent.submitter?.value === "history";
    const { name, lat, lon } = selectedLocation;
    setPending(checkHistory ? "history" : "save");
    try {
      if (checkHistory) {
        history.current = new AbortController();
        const result = await api.getHistory(lat, lon, startDate, history.current.signal);
        setHistoryCount(result.data.length);
      } else {
        await onCreate({
          location_name: name,
          latitude: lat,
          longitude: lon,
          start_date: startDate,
          end_date: endDate,
          request_type: requestType,
        });
      }
    } catch (err) {
      if (err.name !== "AbortError") setError(err.message);
    } finally {
      setPending(null);
    }
  }

  return (
    <form id="request" aria-labelledby="request-title" tabIndex={-1} onSubmit={handleSubmit} className="tile mt-3 space-y-3" aria-busy={Boolean(pending)}>
      <h3 id="request-title" className="text-card font-semibold">
        Save weather for {selectedLocation.name}
      </h3>
      <fieldset disabled={Boolean(pending) || busy} className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:flex lg:items-end">
        <div className="min-w-0 flex-1">
          <label htmlFor="request-type" className="field-label">Weather type</label>
          <select
            id="request-type"
            value={requestType}
            onChange={(e) => {
              setRequestType(e.target.value);
              setStart(null);
              setEnd(null);
              clearFeedback();
            }}
            className="field"
          >
            <option value="current">Current Weather</option>
            <option value="forecast">5-Day Forecast</option>
            <option value="historical">Historical weather</option>
          </select>
        </div>
        <div className="min-w-0 flex-1">
          <label htmlFor="request-start" className="field-label">
            {isForecast ? "Start Date (location)" : "Date (UTC)"}
          </label>
          <input
            id="request-start"
            type="date"
            required
            readOnly={requestType === "current"}
            min={isForecast ? forecastDates[0] : undefined}
            max={isForecast ? forecastDates.at(-1) : today}
            value={startDate}
            onChange={(e) => {
              setStart(e.target.value);
              clearFeedback();
            }}
            className="field"
          />
        </div>
        {isForecast && (
          <div className="min-w-0 flex-1">
            <label htmlFor="request-end" className="field-label">
              End Date (location)
            </label>
            <input
              id="request-end"
              type="date"
              required
              aria-describedby={invalidRange ? "range-error" : undefined}
              aria-invalid={invalidRange}
              min={startDate || forecastDates[0]}
              max={forecastDates.at(-1)}
              value={endDate}
              onChange={(e) => {
                setEnd(e.target.value);
                clearFeedback();
              }}
              className="field"
            />
          </div>
        )}
        <div className="flex flex-col gap-2 sm:col-span-2 sm:flex-row sm:flex-wrap sm:items-end">
          <button
            type="submit"
            disabled={!selectedLocation || (isForecast && !forecastDates.length)}
            className="btn btn-primary flex-auto"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            {pending === "save" ? "Saving..." : "Save weather"}
          </button>
          {requestType === "historical" && (
            <button
              type="submit"
              value="history"
              disabled={!selectedLocation}
              className="btn flex-auto"
            >
              <Calendar aria-hidden="true" className="h-4 w-4" />
              {pending === "history" ? "Checking..." : "Query History"}
            </button>
          )}
        </div>
      </fieldset>

      {invalidRange && (
        <p id="range-error" role="alert" className="text-label text-error">Choose an end date on or after the start date.</p>
      )}

      {isForecast && !forecastDates.length && (
        <p role="status" className="text-label text-muted">A forecast must be available for this location before saving.</p>
      )}
      {error && <Alert>{error}</Alert>}
      {historyCount != null && (
        <p role="status" className="notice bg-success-soft text-success">
          Historical entries for {selectedLocation.name} on {startDate} (UTC): {historyCount}
        </p>
      )}
    </form>
  );
}
