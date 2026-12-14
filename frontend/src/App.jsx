import { lazy, useEffect, useState } from "react";
import { BookmarkPlus, MapPin } from "lucide-react";
import { api } from "./api/client";
import useWeather from "./hooks/useWeather";
import { forecastOffset } from "./utils/weatherTime";
import AppHeader from "./components/AppHeader";
import LocationBar from "./components/LocationBar";
import CurrentWeatherHero from "./components/CurrentWeatherHero";
import LazyPanel from "./components/LazyPanel";
import ForecastSection from "./components/ForecastSection";
import SavedRequestsPanel from "./components/SavedRequestsPanel";
import PMAcceleratorInfo from "./components/PMAcceleratorInfo";
import Alert from "./components/Alert";

const InteractiveMap = lazy(() => import("./components/InteractiveMap"));

function WeatherOverview({ location, offsetMinutes }) {
  const current = useWeather(location, api.getCurrentWeather);

  return (
    <div className="grid grid-cols-1 gap-gutter lg:grid-cols-12">
      <div className="min-w-0 lg:col-span-7">
        <CurrentWeatherHero location={location} current={current} offsetMinutes={offsetMinutes} />
      </div>
      <div className="min-w-0 lg:col-span-5">
        <LazyPanel label="Location map" className="h-full min-h-[clamp(22rem,calc(42svh+5rem),26rem)] sm:min-h-[26rem]">
          <InteractiveMap location={location} current={current} />
        </LazyPanel>
      </div>
    </div>
  );
}

export default function App() {
  const [selectedLocation, setSelectedLocation] = useState(null);
  const forecast = useWeather(selectedLocation, api.getForecast);
  const locationLabel = selectedLocation && [selectedLocation.name, selectedLocation.state, selectedLocation.country]
    .filter(Boolean).join(", ");

  useEffect(() => {
    if (!selectedLocation) return;
    if (window.location.hash) window.history.replaceState(window.history.state, "", "#overview");
    document.getElementById("overview").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [selectedLocation]);

  return (
    <div className="min-h-screen pb-[calc(5rem+env(safe-area-inset-bottom))] sm:pb-0">
      <AppHeader location={selectedLocation} onSelectLocation={setSelectedLocation} />

      <main className="mx-auto max-w-7xl space-y-gutter p-gutter">
        <section id="overview" aria-labelledby="page-title" tabIndex={-1} className="outline-none">
          {!selectedLocation ? (
            <div className="panel welcome relative bg-accent-soft pb-24 pt-8 sm:p-10 lg:p-12">
              <div className="relative max-w-xl">
                <p className="eyebrow">Weather intelligence</p>
                <h1 id="page-title" className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
                  Weather, understood.
                </h1>
                <p className="mb-6 mt-3 max-w-md text-body text-secondary">
                  Find a location to explore current conditions, a five-day forecast and an interactive map.
                </p>
                <LocationBar onSelectLocation={setSelectedLocation} welcome />
              </div>
            </div>
          ) : (
            <>
              <div className="mb-3 flex items-center justify-between gap-2 sm:mb-5">
                <div className="min-w-0 flex-1">
                  <p className="eyebrow hidden sm:block">Weather overview</p>
                  <h1 id="page-title" className="flex items-center gap-2 text-xl font-bold leading-tight tracking-tight sm:mt-1 sm:text-page">
                    <MapPin aria-hidden="true" className="h-5 w-5 shrink-0 text-accent sm:h-6 sm:w-6" />
                    {locationLabel}
                  </h1>
                </div>
                <a href="#request" className="btn px-2.5 sm:px-3.5" aria-label="Save weather">
                  <BookmarkPlus aria-hidden="true" className="h-4 w-4 text-accent" />
                  <span>Save<span className="hidden sm:inline"> weather</span></span>
                </a>
              </div>

              <WeatherOverview
                location={selectedLocation}
                offsetMinutes={forecastOffset(forecast.data?.days[0]?.entries[0]?.recorded_at)}
              />
            </>
          )}
        </section>

        {selectedLocation && (
          <section id="forecast" aria-label="Forecast" tabIndex={-1}>
            {forecast.error ? (
              <Alert warning onRetry={forecast.retry}>Forecast unavailable. {forecast.error}</Alert>
            ) : (
              <ForecastSection forecast={forecast.data} loading={forecast.loading} />
            )}
          </section>
        )}

        <SavedRequestsPanel
          selectedLocation={selectedLocation}
          onSelectLocation={setSelectedLocation}
          forecast={forecast.data}
        />

        <PMAcceleratorInfo />
      </main>
    </div>
  );
}
