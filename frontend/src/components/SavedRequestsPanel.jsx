import { useState } from "react";
import { Download, RefreshCw, Trash2, Calendar, Plus, AlertCircle } from "lucide-react";
import { api } from "../api/client";

export default function SavedRequestsPanel({
  selectedLocation,
  requests,
  onRefreshList,
  loadingList,
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [requestType, setRequestType] = useState("current");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [historyResult, setHistoryResult] = useState(null);

  async function handleSave(e) {
    e.preventDefault();
    if (!selectedLocation) {
      setError("Select a location first.");
      return;
    }
    if (startDate > endDate) {
      setError("Start date must not be after end date.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await api.createRequest({
        location_name: selectedLocation.name,
        latitude: selectedLocation.lat,
        longitude: selectedLocation.lon,
        start_date: startDate,
        end_date: endDate,
        request_type: requestType,
      });
      await onRefreshList();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCheckHistory() {
    if (!selectedLocation) return;
    setError("");
    setHistoryResult(null);
    try {
      const data = await api.getHistory(selectedLocation.lat, selectedLocation.lon, startDate);
      setHistoryResult(data);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleRefreshRecord(req) {
    setError("");
    try {
      await api.updateRequest(req.id, { request_type: "current" });
      await onRefreshList();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(id) {
    setError("");
    try {
      await api.deleteRequest(id);
      await onRefreshList();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-colors duration-200 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Saved Searches &amp; Historical Records</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Persist OpenWeather snapshots to Supabase PostgreSQL and export in JSON, CSV, or PDF.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {["json", "csv", "pdf"].map((fmt) => (
            <a
              key={fmt}
              href={api.exportUrl(fmt)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium uppercase text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Download className="h-3.5 w-3.5" />
              {fmt}
            </a>
          ))}
        </div>
      </div>

      <form onSubmit={handleSave} className="mt-5 grid grid-cols-1 gap-3 rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">Start Date</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">End Date</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">Dataset</label>
          <select
            value={requestType}
            onChange={(e) => setRequestType(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="current">Current Weather</option>
            <option value="forecast">5-Day Forecast</option>
            <option value="historical">Historical (3.0 Timemachine)</option>
          </select>
        </div>
        <div className="flex items-end gap-2 sm:col-span-2">
          <button
            type="submit"
            disabled={submitting || !selectedLocation}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-sky-700 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            {submitting ? "Saving..." : "Save to Supabase"}
          </button>
          <button
            type="button"
            onClick={handleCheckHistory}
            disabled={!selectedLocation}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
          >
            <Calendar className="h-3.5 w-3.5" />
            Query History
          </button>
        </div>
      </form>

      {error && (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {historyResult && (
        <div className="mt-3 rounded-xl border border-sky-200 bg-sky-50 p-3 text-xs text-sky-900">
          Historical Timemachine response received ({historyResult.data?.length || 0} entries).
        </div>
      )}

      <div className="mt-5 space-y-2.5">
        {loadingList ? (
          <p className="text-xs text-slate-500">Loading saved requests...</p>
        ) : requests.length === 0 ? (
          <p className="text-xs text-slate-500">
            No saved weather requests yet. Select a location above and click &ldquo;Save to Supabase&rdquo;.
          </p>
        ) : (
          requests.map((req) => {
            const latest = req.records?.[0];
            return (
              <div
                key={req.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      {req.location_name}
                      {req.country ? `, ${req.country}` : ""}
                    </span>
                    <span className="rounded-full bg-slate-200/70 px-2 py-0.5 text-[11px] font-medium uppercase text-slate-700">
                      {req.request_type}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {req.start_date} → {req.end_date} ·{" "}
                    {latest
                      ? `${Math.round(latest.temperature_c)}°C (${latest.weather_description})`
                      : "No records"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleRefreshRecord(req)}
                    title="Refresh weather"
                    className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 transition hover:bg-slate-100"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(req.id)}
                    title="Delete request"
                    className="rounded-lg border border-slate-200 bg-white p-1.5 text-rose-600 transition hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
