import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, Bookmark, ChevronDown, RefreshCw, Trash2 } from "lucide-react";
import Alert from "./Alert";
import { api } from "../api/client";
import { describeRecords, filterRequests, storedTime } from "../utils/weatherRequests";
import ExportControls from "./ExportControls";
import SavedRequestDetails from "./SavedRequestDetails";
import WeatherRequestForm from "./WeatherRequestForm";

const defaults = { search: "", type: "", date: "", order: "newest" };
const badgeColors = {
  current: "bg-accent-soft text-accent",
  historical: "bg-subtle text-secondary",
  forecast: "bg-success-soft text-success",
};

function RequestFilters({ filters, onChange }) {
  function change(event) {
    onChange({ ...filters, [event.target.name]: event.target.value });
  }

  return (
    <div className="grid grid-cols-2 items-end gap-2 sm:gap-3 lg:flex">
      <label className="col-span-2 min-w-0 lg:flex-1">
        <span className="field-label">Search locations</span>
        <input name="search" type="search" enterKeyHint="search" className="field" placeholder="City, region or country"
          value={filters.search} onChange={change} />
      </label>
      <label className="min-w-0">
        <span className="field-label">Request type</span>
        <select name="type" className="field px-1.5 sm:px-3" value={filters.type} onChange={change}>
          <option value="">All types</option>
          <option value="current">Current</option>
          <option value="forecast">Forecast</option>
          <option value="historical">Historical</option>
        </select>
      </label>
      <label className="min-w-0">
        <span className="field-label">Sort by</span>
        <select name="order" className="field px-1.5 sm:px-3" value={filters.order} onChange={change}>
          <option value="newest">Newest</option>
          <option value="oldest">Oldest</option>
        </select>
      </label>
      <label className="col-span-2 min-w-0 sm:col-span-1">
        <span className="field-label">Requested weather date</span>
        <input name="date" type="date" className="field" value={filters.date} onChange={change} />
      </label>
      <button type="button" className="btn col-span-2 sm:col-span-1" onClick={() => onChange(defaults)}>
        Clear filters
      </button>
    </div>
  );
}

export default function SavedRequestsPanel({ selectedLocation, onSelectLocation, forecast }) {
  const [requests, setRequests] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState("");
  const [filters, setFilters] = useState(defaults);
  const [showAll, setShowAll] = useState(false);
  const [expanded, setExpanded] = useState(null);
  const [pending, setPending] = useState("");
  const [feedback, setFeedback] = useState(null);
  const listRequest = useRef(null);
  const writing = useRef(false);

  async function loadRequests() {
    listRequest.current?.abort();
    listRequest.current = new AbortController();
    const { signal } = listRequest.current;
    setLoadingList(true);
    setListError("");
    try {
      const data = await api.listRequests(signal);
      if (!signal.aborted) setRequests(data);
    } catch (err) {
      if (!signal.aborted) setListError(err.message);
    } finally {
      if (!signal.aborted) setLoadingList(false);
    }
  }

  useEffect(() => {
    loadRequests();
    return () => listRequest.current?.abort();
  }, []);

  function changeFilters(next) {
    setFilters(next);
    setShowAll(false);
    setExpanded(null);
  }

  function reload() {
    setFeedback(null);
    loadRequests();
  }

  async function mutate(action, request, name) {
    if (writing.current) return false;
    if (action === "delete" && !window.confirm(
      `Delete ${request.request_type} weather for ${request.location_name}?\nSaved ${storedTime(request.created_at)}\n\nThis removes all ${request.records.length} stored readings and cannot be undone.`
    )) return false;

    writing.current = true;
    setPending(action);
    setFeedback(null);
    try {
      if (action === "delete") {
        await api.deleteRequest(request.id);
        setRequests((rows) => rows.filter((row) => row.id !== request.id));
        setExpanded(null);
        setFeedback({ message: `Deleted the ${request.request_type} request for ${request.location_name}.` });
      } else {
        const creating = action === "create";
        const saved = creating ? await api.createRequest(request) : await api.renameRequest(request, name);
        setRequests((rows) => [saved, ...rows.filter((row) => row.id !== saved.id)]);
        if (creating) changeFilters(defaults);
        setFeedback({
          action,
          message: creating
            ? `Saved ${saved.request_type} weather for ${saved.location_name}. ${saved.records.length} ${saved.records.length === 1 ? "reading" : "readings"} stored.`
            : `Location label updated to ${saved.location_name}.`,
        });
      }
      if (action !== "rename") loadRequests();
      return true;
    } catch (err) {
      setFeedback({ action, error: err.message });
      return false;
    } finally {
      writing.current = false;
      setPending("");
    }
  }

  const matches = useMemo(() => filterRequests(requests, filters), [requests, filters]);
  const total = requests.reduce((sum, request) => sum + request.records.length, 0);
  const busy = Boolean(pending);
  const status = { create: "Saving request…", rename: "Updating label…", delete: "Deleting request…" };
  const notice = feedback?.error ? (
    <Alert onRetry={reload}>{feedback.error} Reload the list to verify saved data before trying again.</Alert>
  ) : feedback?.message && (
    <p role="status" className="notice bg-success-soft text-success">{feedback.message}</p>
  );

  return (
    <section id="saved" aria-labelledby="saved-title" tabIndex={-1} className="panel space-y-4 p-3 sm:space-y-5 sm:p-panel">
      <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
        <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:gap-3">
          <div>
            <h2 id="saved-title" className="section-heading flex items-center gap-2">
              <Bookmark className="h-5 w-5 text-accent" aria-hidden="true" />
              Saved weather
            </h2>
            {!loadingList && !listError && (
              <p className="section-note">
                {requests.length} {requests.length === 1 ? "request" : "requests"} · {total} stored {total === 1 ? "reading" : "readings"}
              </p>
            )}
          </div>
          <button type="button" className="btn btn-icon" aria-label="Reload saved requests" title="Reload saved requests"
            disabled={busy || loadingList} onClick={reload}>
            <RefreshCw className={`h-4 w-4 ${loadingList ? "motion-safe:animate-spin" : ""}`} aria-hidden="true" />
          </button>
        </div>
        <ExportControls disabled={busy || loadingList || Boolean(listError) || !total} />
      </div>

      {requests.length > 0 && <RequestFilters filters={filters} onChange={changeFilters} />}
      {loadingList && <p role="status" className="text-sm text-muted">Loading saved requests…</p>}
      {listError && (
        <Alert onRetry={loadRequests}>
          Could not load saved requests. {listError} {requests.length > 0 && "Showing last known records."}
        </Alert>
      )}
      {pending && <p role="status" className="text-sm text-secondary">{status[pending]}</p>}
      {feedback?.action !== "create" && notice}

      {!loadingList && !listError && !matches.length && (
        <p className="empty-state">
          {requests.length ? "No requests match these filters." : "No saved weather yet. Choose a location and save your first request."}
        </p>
      )}
      {matches.length > 0 && (
        <div className="space-y-3" aria-busy={loadingList}>
          <p role="status" className="text-label text-muted">
            Showing {showAll ? matches.length : Math.min(matches.length, 4)} of {matches.length} matching {matches.length === 1 ? "request" : "requests"}
          </p>
          {(showAll ? matches : matches.slice(0, 4)).map((req) => (
            <article key={req.id} aria-labelledby={`saved-${req.id}`} className="space-y-3 rounded-tile border border-line p-2.5 sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 id={`saved-${req.id}`} className="text-card font-bold">{req.location_name}{req.country && `, ${req.country}`}</h3>
                    <span className={`badge capitalize ${badgeColors[req.request_type] || ""}`}>{req.request_type}</span>
                    <span className="font-mono text-xs text-muted">#{req.id.slice(0, 8)}</span>
                  </div>
                  <p className="text-sm text-secondary">{describeRecords(req)}</p>
                  <p className="text-label text-muted">
                    Saved <time dateTime={req.created_at}>{storedTime(req.created_at)}</time>
                    {req.request_type !== "forecast" && ` · Requested ${req.start_date} UTC`}
                  </p>
                </div>
                <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                  <button type="button" className="btn grow gap-1 px-2 sm:grow-0 sm:px-2.5"
                    aria-label={`Details for ${req.location_name} ${req.request_type} request`} aria-expanded={expanded === req.id}
                    onClick={() => setExpanded(expanded === req.id ? null : req.id)}>
                    Details <ChevronDown aria-hidden="true" className={`h-4 w-4 ${expanded === req.id ? "rotate-180" : ""}`} />
                  </button>
                  <button type="button" className="btn grow gap-1 px-2 text-accent sm:grow-0 sm:px-2.5"
                    title={`View current weather for ${req.location_name}`}
                    aria-label={`View live weather for ${req.location_name}`}
                    onClick={() => onSelectLocation({
                      name: req.location_name, state: req.state, country: req.country,
                      lat: req.latitude, lon: req.longitude,
                    })}>
                    Live <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
                  </button>
                  <button type="button" className="btn btn-icon btn-danger" disabled={busy || loadingList}
                    title="Delete request" aria-label={`Delete ${req.request_type} request for ${req.location_name}`}
                    onClick={() => mutate("delete", req)}>
                    <Trash2 aria-hidden="true" className="h-4 w-4" />
                  </button>
                </div>
              </div>
              {expanded === req.id && (
                <SavedRequestDetails request={req} busy={busy || loadingList} onRename={(saved, name) => mutate("rename", saved, name)} />
              )}
            </article>
          ))}
          {matches.length > 4 && (
            <button type="button" className="btn" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>
              {showAll ? "Show fewer requests" : `Show all ${matches.length} requests`}
            </button>
          )}
        </div>
      )}

      {feedback?.action === "create" && notice}

      {selectedLocation && (
        <WeatherRequestForm
          key={`${selectedLocation.lat},${selectedLocation.lon}`}
          selectedLocation={selectedLocation}
          forecast={forecast}
          busy={busy}
          onCreate={(payload) => mutate("create", payload)}
        />
      )}
    </section>
  );
}
