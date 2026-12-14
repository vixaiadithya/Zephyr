import { lazy, useState } from "react";
import { CalendarDays, Check, Droplet } from "lucide-react";
import { forecastOffset } from "../utils/weatherTime";
import LazyPanel from "./LazyPanel";

const ForecastChart = lazy(() => import("./ForecastChart"));

const weekday = new Intl.DateTimeFormat(undefined, { timeZone: "UTC", weekday: "short" });
const monthDay = new Intl.DateTimeFormat(undefined, { timeZone: "UTC", month: "short", day: "numeric" });

function ForecastDay({ day, selected, onSelect }) {
  const date = Date.parse(day.date);
  const condition = day.weather_description || day.weather_main || "Condition unavailable";

  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-controls="forecast-chart"
      onClick={onSelect}
      className="flex w-full items-center gap-1.5 rounded-tile border border-divider px-2 py-2 text-left hover:bg-subtle aria-pressed:border-accent aria-pressed:bg-accent-soft sm:gap-3 sm:px-3"
    >
      <time dateTime={day.date} className="w-14 shrink-0 text-sm font-bold">
        <span className="flex items-center gap-1">{weekday.format(date)}{selected && <Check className="h-4 w-4 text-accent" aria-hidden="true" />}</span>
        <span className="block text-label font-medium text-muted">{monthDay.format(date)}</span>
      </time>
      <span className="flex min-w-0 flex-1 items-center gap-1 sm:gap-1.5">
        {day.weather_icon && (
          <img
            src={`https://openweathermap.org/img/wn/${day.weather_icon}.png`}
            alt=""
            className="weather-icon h-7 w-7 shrink-0 min-[375px]:h-10 min-[375px]:w-10"
          />
        )}
        <span className="min-w-0">
          <span className="block text-sm font-medium first-letter:uppercase">{condition}</span>
          <span className="flex items-center gap-1 text-label text-weather-wind">
            <Droplet aria-hidden="true" className="h-3.5 w-3.5" />
            <span className="sr-only">Peak precipitation chance </span>
            {day.pop_pct == null ? "Unavailable" : `${day.pop_pct}%`}
          </span>
        </span>
      </span>
      <span className="shrink-0 text-right tabular-nums">
        <span className="block font-bold"><span className="sr-only">High </span>{day.temp_max_c == null ? "—" : `${Math.round(day.temp_max_c)}°`}</span>
        <span className="block text-sm text-muted"><span className="sr-only">Low </span>{day.temp_min_c == null ? "—" : `${Math.round(day.temp_min_c)}°`}</span>
      </span>
    </button>
  );
}

export default function ForecastSection({ forecast, loading }) {
  const [selectedDay, setSelectedDay] = useState(null);

  if (loading) {
    return (
      <div className="panel" role="status">
        <span className="sr-only">Loading forecast…</span>
        <div className="skeleton h-5 w-48" />
        <div className="skeleton mt-4 h-48" />
      </div>
    );
  }

  if (!forecast?.days?.length) return null;

  const days = forecast.days.filter((day) => day.entries.length);
  if (!days.length) return <p className="panel empty-state">No forecast intervals available.</p>;

  const selected = days.includes(selectedDay) ? selectedDay : null;
  const entries = selected ? selected.entries : days.flatMap((day) => day.entries);
  const zone = forecastOffset(entries[0]?.recorded_at) ? "Location time" : "UTC";

  return (
    <div className="grid gap-gutter lg:grid-cols-12">
      <div className="panel p-3 sm:p-panel lg:col-span-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="section-heading flex items-center gap-1.5 max-[359px]:text-base">
            <CalendarDays className="h-5 w-5 text-accent" aria-hidden="true" />
            {days.length}-Day Forecast
          </h2>
          <button
            type="button"
            aria-controls="forecast-chart"
            aria-pressed={!selected}
            onClick={() => setSelectedDay(null)}
            className="btn px-2 text-label aria-pressed:border-transparent sm:px-3.5 sm:text-sm aria-pressed:bg-accent-soft aria-pressed:text-accent"
          >
            All days
          </button>
        </div>
        <p className="section-note">Peak precipitation · High / low (°C) · <span className="whitespace-nowrap">{zone}</span></p>
        <div className="mt-3 grid gap-2">
          {days.map((day) => (
            <ForecastDay
              key={day.date}
              day={day}
              selected={selected === day}
              onSelect={() => setSelectedDay(selected === day ? null : day)}
            />
          ))}
        </div>
      </div>

      <LazyPanel label="Forecast chart" className="min-h-96 lg:col-span-7">
        <ForecastChart
          entries={entries}
          period={selected ? monthDay.format(Date.parse(selected.date)) : "All days"}
          zone={zone}
        />
      </LazyPanel>
    </div>
  );
}
