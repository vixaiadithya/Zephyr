import { useEffect, useRef, useState } from "react";
import { LocateFixed, MapPin, Search, Loader2 } from "lucide-react";
import { api } from "../api/client";
import { uniqueLocations } from "../utils/locations";
import Alert from "./Alert";

function getPosition() {
  return new Promise((resolve, reject) => {
    if (!window.isSecureContext) {
      reject(new Error("Location access requires HTTPS. Search for a city instead."));
      return;
    }
    if (!navigator.geolocation) {
      reject(new Error("Geolocation is not supported by your browser."));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, (err) => {
      const reasons = {
        1: "Location permission denied. Allow access in your browser settings or search for a city.",
        2: "Location unavailable. Check your device’s location settings or search for a city.",
        3: "Location request timed out. Try again or search for a city.",
      };
      reject(new Error(reasons[err.code] || "Could not detect your location. Search for a city instead."));
    }, { timeout: 10000, maximumAge: 60000 });
  });
}

export default function LocationBar({ onSelectLocation, welcome = false }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [pending, setPending] = useState(null);
  const [error, setError] = useState("");
  const lookup = useRef(null);
  const input = useRef(null);
  const container = useRef(null);

  useEffect(() => () => lookup.current?.abort(), []);

  useEffect(() => {
    if (!results.length && !error) return;
    if (welcome && window.matchMedia("(max-width: 767px), (max-height: 540px)").matches) {
      container.current.scrollIntoView({ block: "start" });
    }
    function dismiss(event) {
      if (!container.current.contains(event.target)) {
        setResults([]);
        setError("");
      }
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [results, error, welcome]);

  function select(location) {
    resetLookup();
    setQuery("");
    onSelectLocation(location);
  }

  function resetLookup() {
    lookup.current?.abort();
    setPending(null);
    setResults([]);
    setError("");
  }

  async function search(usePosition) {
    const trimmed = query.trim();
    if (!usePosition && !trimmed) {
      setError("Enter a city or postal code.");
      return;
    }
    resetLookup();
    lookup.current = new AbortController();
    const { signal } = lookup.current;
    setPending(usePosition ? "position" : "search");
    try {
      if (usePosition) {
        const { coords } = await getPosition();
        if (signal.aborted) return;
        const { latitude: lat, longitude: lon } = coords;
        const [location] = await api.searchLocations({ lat, lon, limit: 1 }, signal);
        if (!signal.aborted) {
          // Reverse geocoding can return the nearby town's center.
          select({ name: "Current location", ...location, lat, lon });
        }
        return;
      }
      const isZip = /^\d{4,10}(,[A-Za-z]{2})?$/.test(trimmed);
      const params = isZip ? { zip: trimmed } : { q: trimmed, limit: 5 };
      const data = await api.searchLocations(params, signal);
      if (signal.aborted) return;
      if (data.length) setResults(uniqueLocations(data));
      else setError("No matching locations found.");
    } catch (err) {
      if (!signal.aborted) setError(err.message);
    } finally {
      if (!signal.aborted) setPending(null);
    }
  }

  function handleSearch(e) {
    e.preventDefault();
    input.current.focus();
    search(false);
  }

  return (
    <div
      ref={container}
      className={`z-10 w-full min-w-0 max-w-xl ${welcome ? "relative" : "md:relative"}`}
      onKeyDown={(event) => {
        if (results.length && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
          event.preventDefault();
          const buttons = [...container.current.querySelectorAll("li button")];
          const index = buttons.indexOf(event.target);
          const next = event.key === "ArrowDown" ? index + 1 : index < 0 ? buttons.length - 1 : index - 1;
          (buttons[next] ?? input.current).focus();
        }
        if (event.key === "Escape" && (results.length || error || pending)) {
          event.preventDefault();
          resetLookup();
          input.current.focus();
        }
      }}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
          setResults([]);
          setError("");
        }
      }}
    >
      <form role="search" onSubmit={handleSearch} className={`flex gap-2 ${welcome ? "flex-wrap" : ""}`}>
        <div className="relative min-w-0 flex-1">
          <input
            ref={input}
            type="search"
            enterKeyHint="search"
            spellCheck={false}
            aria-label="Search city or postal code"
            aria-controls={results.length ? "location-results" : undefined}
            autoComplete="off"
            required
            value={query}
            onChange={(e) => {
              resetLookup();
              setQuery(e.target.value);
            }}
            placeholder={welcome ? "City or postal code" : "Search"}
            title="City or postal code"
            className={`field pr-12 ${welcome ? "sm:pr-24" : "border-line bg-subtle"}`}
          />
          <button
            type="submit"
            disabled={pending === "search"}
            aria-label={pending === "search" ? "Searching" : "Search"}
            className={`btn btn-icon absolute right-0 top-0 ${welcome ? "btn-primary sm:w-auto sm:px-3" : "border-transparent bg-transparent text-accent"}`}
          >
            {pending === "search" ? (
              <Loader2 aria-hidden="true" className="h-5 w-5 motion-safe:animate-spin" />
            ) : (
              <Search aria-hidden="true" className="h-5 w-5" />
            )}
            {welcome && <span className="hidden sm:inline">Search</span>}
          </button>
        </div>
        <button
          type="button"
          onClick={() => search(true)}
          disabled={pending === "position"}
          aria-busy={pending === "position"}
          title="Use my location"
          aria-label={pending === "position" ? "Locating…" : "Use my location"}
          className={`btn ${welcome ? "w-full sm:w-auto" : "btn-icon"}`}
        >
          {pending === "position" ? (
            <Loader2 aria-hidden="true" className="h-5 w-5 motion-safe:animate-spin" />
          ) : (
            <LocateFixed aria-hidden="true" className="h-5 w-5 text-accent" />
          )}
          {welcome && (pending === "position" ? "Locating…" : "Use my location")}
        </button>
      </form>

      <span role="status" className="sr-only">
        {pending === "position" && "Detecting your location…"}
        {pending === "search" && "Searching for locations…"}
        {results.length > 0 && `${results.length} matching locations. Use the arrow keys to choose a result.`}
      </span>

      {error && (
        <div className={welcome ? "mt-2" : "absolute inset-x-2 top-full mt-1 shadow-raised md:inset-x-0"}>
          <Alert>{error}</Alert>
        </div>
      )}

      {results.length > 0 && (
        <ul
          id="location-results"
          aria-label="Matching locations"
          className={`z-30 mt-2 max-h-[45dvh] overflow-y-auto rounded-tile border border-line bg-raised p-1.5 shadow-raised ${
            welcome ? "relative md:absolute md:w-full" : "absolute inset-x-2 top-full md:inset-x-0"
          }`}
        >
          {results.map((item, idx) => (
            <li key={`${item.lat}-${item.lon}-${idx}`}>
              <button
                type="button"
                onClick={() => select(item)}
                className="flex min-h-control w-full flex-wrap items-center justify-between gap-x-3 rounded-control px-3 py-2.5 text-left text-sm hover:bg-accent-soft focus-visible:bg-accent-soft focus-visible:-outline-offset-2"
              >
                <span className="flex items-center gap-2 font-semibold text-ink">
                  <MapPin aria-hidden="true" className="h-4 w-4 shrink-0 text-accent" />
                  {item.name}
                  {item.state ? `, ${item.state}` : ""}
                  {item.country ? `, ${item.country}` : ""}
                </span>
                <span className="text-label tabular-nums text-muted">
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
