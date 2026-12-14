import { Cloud, Compass, Droplets, Eye, Gauge, RefreshCw, Sunrise, Sunset, Wind } from "lucide-react";
import { formatObservationTime } from "../utils/weatherTime";
import Alert from "./Alert";
import ConditionIcon from "./ConditionIcon";

const directions = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

function windDirection(degrees) {
  if (!Number.isFinite(degrees) || degrees < 0 || degrees > 360) return null;
  return `${directions[Math.round(degrees / 45) % 8]} · ${degrees}°`;
}

function measurement(value, unit) {
  return Number.isFinite(value) ? `${value}${unit}` : null;
}

export default function CurrentWeatherHero({ location, current, offsetMinutes }) {
  const { data: weather, loading, error, fetchedAt, refreshing, refreshError, retry } = current;

  if (error) {
    return <Alert warning onRetry={retry}>Current weather unavailable. {error}</Alert>;
  }

  if (loading || !weather) {
    return (
      <div className="panel h-full" role="status">
        <p className="text-sm text-muted">Loading current conditions for {location.name}…</p>
        <div className="skeleton mt-6 h-24" />
        <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {Array.from({ length: 8 }, (_, index) => <div key={index} className="skeleton h-20" />)}
        </div>
      </div>
    );
  }

  const site = [weather.location_name || location.name, weather.country || location.country].filter(Boolean).join(", ");
  const description = weather.weather_description;
  const condition = weather.weather_main || description || "Condition unavailable";
  const { temp_min_c: low, temp_max_c: high, visibility_m: visibility } = weather;
  const showRange = Number.isFinite(low) && Number.isFinite(high) && low <= high;
  const metrics = [
    { label: "Humidity", value: measurement(weather.humidity, "%"), icon: Droplets },
    { label: "Wind speed", value: measurement(weather.wind_speed_ms, " m/s"), icon: Wind, color: "text-weather-wind" },
    { label: "Wind from", value: windDirection(weather.wind_deg), icon: Compass, color: "text-weather-wind" },
    { label: "Pressure", value: measurement(weather.pressure_hpa, " hPa"), icon: Gauge },
    {
      label: "Visibility",
      value: visibility >= 1000 ? `${visibility / 1000} km` : measurement(visibility, " m"),
      icon: Eye,
    },
    { label: "Cloud cover", value: measurement(weather.clouds_pct, "%"), icon: Cloud },
    {
      label: "Sunrise", icon: Sunrise, color: "text-weather-sun",
      value: weather.sunrise && formatObservationTime(weather.sunrise, offsetMinutes),
    },
    {
      label: "Sunset", icon: Sunset, color: "text-weather-sun",
      value: weather.sunset && formatObservationTime(weather.sunset, offsetMinutes),
    },
  ];

  return (
    <section aria-labelledby="current-title" className="panel flex h-full flex-col gap-3 p-3 sm:gap-4 sm:p-panel">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 id="current-title" className="eyebrow">Current conditions</h2>
          <p className="mt-1 text-label text-secondary">Observed in {site}</p>
        </div>
        <button
          type="button"
          className="btn btn-icon sm:w-auto sm:px-3"
          aria-label="Refresh current weather"
          title="Refresh current weather"
          disabled={refreshing}
          onClick={retry}
        >
          <RefreshCw aria-hidden="true" className={`h-4 w-4 ${refreshing ? "motion-safe:animate-spin" : ""}`} />
          <span className="hidden sm:inline">{refreshing ? "Refreshing…" : "Refresh"}</span>
        </button>
      </div>

      <div className="tile flex flex-wrap items-center gap-x-3 gap-y-2 bg-accent-soft px-2.5 sm:gap-x-5 sm:px-5">
        <div className="flex items-center gap-1 sm:gap-3">
          <ConditionIcon weather={weather} />
          <p className="text-temperature font-semibold sm:text-7xl xl:text-8xl">
            {Math.round(weather.temperature_c)}<span className="align-top text-[0.5em]">°C</span>
          </p>
        </div>
        <div className="min-w-0 grow basis-24 sm:basis-40">
          <p className="text-base font-bold first-letter:uppercase sm:text-xl">{condition}</p>
          {description && description.toLowerCase() !== condition.toLowerCase() && (
            <p className="text-sm text-secondary first-letter:uppercase sm:text-body">{description}</p>
          )}
          {weather.feels_like_c != null && (
            <p className="mt-0.5 text-label text-secondary sm:mt-1 sm:text-sm">Feels like {Math.round(weather.feels_like_c)}°C</p>
          )}
        </div>
        {showRange && (
          <p className="w-full text-label text-secondary">
            <span className="sr-only sm:not-sr-only">Current area range · </span><span className="whitespace-nowrap">Low {low}°C</span> · <span className="whitespace-nowrap">High {high}°C</span>
          </p>
        )}
      </div>

      <p className="text-label text-secondary">
        <span className="sr-only sm:not-sr-only">Observed </span><time dateTime={weather.recorded_at}>{formatObservationTime(weather.recorded_at, offsetMinutes, true)}</time>
        {" · "}<span className="whitespace-nowrap">{offsetMinutes ? "Location time" : "Times in UTC"}</span>
      </p>

      <dl className="grid grow grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2">
        {metrics.map(({ label, value, icon: Icon, color = "text-accent" }) => (
          <div key={label} className="min-w-0 rounded-tile border border-divider px-2 py-2 sm:px-2.5 sm:py-3 xl:px-3">
            <dt className="flex items-center gap-1.5 text-label font-medium text-muted">
              <Icon aria-hidden="true" className={`h-4 w-4 shrink-0 ${color}`} />
              {label}
            </dt>
            <dd className="mt-0.5 text-base font-semibold tabular-nums sm:mt-1 sm:text-metric">
              {value ?? <span className="text-label font-medium text-muted">Unavailable</span>}
            </dd>
          </div>
        ))}
      </dl>

      {refreshError && <Alert warning>Refresh failed. Showing the previous reading. {refreshError}</Alert>}
      <div className="flex flex-wrap justify-between gap-x-2 border-t border-divider pt-2 sm:pt-3 text-label text-muted">
        <span>OpenWeather</span>
        <span role="status">
          {refreshing ? "Refreshing current weather…" : (
            <>Last fetched <time dateTime={fetchedAt}>{formatObservationTime(fetchedAt, offsetMinutes)}</time></>
          )}
        </span>
      </div>
    </section>
  );
}
