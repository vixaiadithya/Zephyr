import { Droplets, Eye, Gauge, Sunrise, Sunset, Wind, Cloud } from "lucide-react";

function formatTime(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function CurrentWeatherHero({ weather, loading }) {
  if (loading) {
    return (
      <div className="animate-pulse rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="h-6 w-40 rounded bg-slate-200 dark:bg-slate-700" />
        <div className="mt-4 h-14 w-28 rounded bg-slate-200 dark:bg-slate-700" />
        <div className="mt-6 grid grid-cols-3 gap-3">
          <div className="h-16 rounded-xl bg-slate-100 dark:bg-slate-800" />
          <div className="h-16 rounded-xl bg-slate-100 dark:bg-slate-800" />
          <div className="h-16 rounded-xl bg-slate-100 dark:bg-slate-800" />
        </div>
      </div>
    );
  }

  if (!weather) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-8 text-center dark:border-slate-700 dark:bg-slate-900/60">
        <p className="text-sm font-medium text-slate-700 dark:text-slate-200">No location selected yet</p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Search for a city, postal code, or use your current location to inspect live conditions.
        </p>
      </div>
    );
  }

  const metrics = [
    { label: "Humidity", value: weather.humidity != null ? `${weather.humidity}%` : "—", icon: Droplets },
    {
      label: "Wind",
      value: weather.wind_speed_ms != null ? `${weather.wind_speed_ms} m/s` : "—",
      icon: Wind,
    },
    {
      label: "Pressure",
      value: weather.pressure_hpa != null ? `${weather.pressure_hpa} hPa` : "—",
      icon: Gauge,
    },
    {
      label: "Visibility",
      value: weather.visibility_m != null ? `${(weather.visibility_m / 1000).toFixed(1)} km` : "—",
      icon: Eye,
    },
    { label: "Cloudiness", value: weather.clouds_pct != null ? `${weather.clouds_pct}%` : "—", icon: Cloud },
    { label: "Sunrise", value: formatTime(weather.sunrise), icon: Sunrise },
    { label: "Sunset", value: formatTime(weather.sunset), icon: Sunset },
  ];

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-colors duration-200 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">Current Conditions</p>
          <h2 className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {weather.location_name}
            {weather.country ? `, ${weather.country}` : ""}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {weather.lat.toFixed(4)}, {weather.lon.toFixed(4)} · Updated{" "}
            {new Date(weather.recorded_at).toLocaleString()}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {weather.weather_icon && (
            <img
              src={`https://openweathermap.org/img/wn/${weather.weather_icon}@2x.png`}
              alt={weather.weather_description || "Weather icon"}
              className="h-16 w-16"
            />
          )}
          <div className="text-right">
            <div className="text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {Math.round(weather.temperature_c)}°C
            </div>
            <p className="text-sm capitalize text-slate-600 dark:text-slate-300">{weather.weather_description}</p>
            {weather.feels_like_c != null && (
              <p className="text-xs text-slate-400">Feels like {Math.round(weather.feels_like_c)}°C</p>
            )}
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {metrics.map(({ label, value, icon: Icon }) => (
          <div key={label} className="rounded-xl border border-slate-100 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-800/60">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <Icon className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
              <span>{label}</span>
            </div>
            <div className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">{value}</div>
          </div>
        ))}
      </div>
    </section>
  );
}
