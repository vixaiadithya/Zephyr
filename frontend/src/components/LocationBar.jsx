import { useState } from "react";
import { MapPin, Search, Loader2 } from "lucide-react";

export default function LocationBar({ onSelectLocation, onUseCurrentLocation, loading }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");

  async function handleSearch(e) {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setSearching(true);
    setError("");
    try {
      const isZip = /^\d{4,10}(,[A-Za-z]{2})?$/.test(trimmed);
      const params = isZip ? { zip: trimmed } : { q: trimmed, limit: 5 };
      const res = await fetch(`/api/v1/locations/search?${new URLSearchParams(params)}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.detail?.message || "Location search failed.");
      }
      setResults(data);
    } catch (err) {
      setError(err.message);
      setResults([]);
    } finally {
      setSearching(false);
    }
  }

  return (
    <div className="relative w-full max-w-xl">
      <form onSubmit={handleSearch} className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search city or postal code (e.g., Tokyo, 10001,US)..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 shadow-sm outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder-slate-400 dark:focus:ring-sky-900/40"
          />
        </div>
        <button
          type="submit"
          disabled={searching || loading}
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-50 dark:bg-sky-600 dark:hover:bg-sky-500"
        >
          {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : "Search"}
        </button>
        <button
          type="button"
          onClick={onUseCurrentLocation}
          disabled={loading}
          title="Use current location"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <MapPin className="h-4 w-4 text-sky-600" />
          <span className="hidden sm:inline">Current</span>
        </button>
      </form>

      {error && <p className="mt-1.5 text-xs text-rose-600">{error}</p>}

      {results.length > 0 && (
        <ul className="absolute z-30 mt-2 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-800">
          {results.map((item, idx) => (
            <li key={`${item.lat}-${item.lon}-${idx}`}>
              <button
                type="button"
                onClick={() => {
                  onSelectLocation(item);
                  setResults([]);
                }}
                className="flex w-full items-center justify-between px-4 py-2.5 text-left text-sm transition hover:bg-slate-50 dark:hover:bg-slate-700/70"
              >
                <span className="font-medium text-slate-900 dark:text-slate-100">
                  {item.name}
                  {item.state ? `, ${item.state}` : ""}
                  {item.country ? `, ${item.country}` : ""}
                </span>
                <span className="text-xs text-slate-400">
                  {item.lat.toFixed(2)}, {item.lon.toFixed(2)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
