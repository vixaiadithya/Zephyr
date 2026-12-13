import { useEffect, useState } from "react";
import { Wind, AlertTriangle, Sun, Moon } from "lucide-react";
import { api } from "./api/client";
import LocationBar from "./components/LocationBar";
import CurrentWeatherHero from "./components/CurrentWeatherHero";
import InteractiveMap from "./components/InteractiveMap";
import ForecastSection from "./components/ForecastSection";
import SavedRequestsPanel from "./components/SavedRequestsPanel";
import PMAcceleratorInfo from "./components/PMAcceleratorInfo";

export default function App() {
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [currentWeather, setCurrentWeather] = useState(null);
  const [forecast, setForecast] = useState(null);
  const [loadingWeather, setLoadingWeather] = useState(false);
  const [weatherError, setWeatherError] = useState("");
  const [requests, setRequests] = useState([]);
  const [loadingList, setLoadingList] = useState(false);
  const [theme, setTheme] = useState(() =>
    document.documentElement.classList.contains("dark") ? "dark" : "light"
  );

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.classList.toggle("dark", next === "dark");
    try {
      localStorage.setItem("zephyr-theme", next);
    } catch {}
  }

  async function loadRequests() {
    setLoadingList(true);
    try {
      const data = await api.listRequests();
      setRequests(data);
    } catch {
      // Backend or DB may not be configured yet; handled gracefully
    } finally {
      setLoadingList(false);
    }
  }

  useEffect(() => {
    loadRequests();
  }, []);

  async function loadWeatherForLocation(loc) {
    setSelectedLocation(loc);
    setLoadingWeather(true);
    setWeatherError("");
    try {
      const [cur, fc] = await Promise.all([
        api.getCurrentWeather(loc.lat, loc.lon),
        api.getForecast(loc.lat, loc.lon),
      ]);
      setCurrentWeather(cur);
      setForecast(fc);
    } catch (err) {
      setWeatherError(err.message);
      setCurrentWeather(null);
      setForecast(null);
    } finally {
      setLoadingWeather(false);
    }
  }

  function handleUseCurrentLocation() {
    if (!navigator.geolocation) {
      setWeatherError("Geolocation is not supported by your browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        try {
          const candidates = await api.searchLocations({ lat: latitude, lon: longitude, limit: 1 });
          const loc = candidates[0] || { name: "Current Location", lat: latitude, lon: longitude };
          await loadWeatherForLocation(loc);
        } catch (err) {
          setWeatherError(err.message);
        }
      },
      () => {
        setWeatherError("Location permission denied. Please search for a city instead.");
      }
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 transition-colors duration-200 dark:bg-slate-950">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur transition-colors duration-200 dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-600 text-white shadow-sm">
              <Wind className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">Zephyr</h1>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Weather, understood.</p>
            </div>
          </div>

          <div className="flex w-full items-center gap-2 sm:w-auto sm:flex-1 sm:justify-end">
            <LocationBar
              onSelectLocation={loadWeatherForLocation}
              onUseCurrentLocation={handleUseCurrentLocation}
              loading={loadingWeather}
            />
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
              title={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {theme === "dark" ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {weatherError && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>{weatherError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <CurrentWeatherHero weather={currentWeather} loading={loadingWeather} />
          </div>
          <div className="lg:col-span-5">
            <InteractiveMap location={selectedLocation} />
          </div>
        </div>

        <ForecastSection forecast={forecast} loading={loadingWeather} />

        <SavedRequestsPanel
          selectedLocation={selectedLocation}
          requests={requests}
          onRefreshList={loadRequests}
          loadingList={loadingList}
        />

        <PMAcceleratorInfo />
      </main>
    </div>
  );
}
