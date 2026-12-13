import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export default function ForecastSection({ forecast, loading }) {
  if (loading) {
    return (
      <div className="animate-pulse rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="h-5 w-48 rounded bg-slate-200 dark:bg-slate-700" />
        <div className="mt-4 h-48 rounded-xl bg-slate-100 dark:bg-slate-800" />
      </div>
    );
  }

  if (!forecast || !forecast.days?.length) return null;

  const chartData = forecast.days.flatMap((day) =>
    day.entries.map((entry) => ({
      time: new Date(entry.recorded_at).toLocaleString([], {
        weekday: "short",
        hour: "2-digit",
      }),
      temp: Number(entry.temperature_c.toFixed(1)),
    }))
  );

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-colors duration-200 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">5-Day Forecast</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Daily min/max summaries and 3-hour temperature progression (°C)
          </p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {forecast.days.map((day) => (
          <div
            key={day.date}
            className="flex flex-col justify-between rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/60"
          >
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              {new Date(day.date + "T00:00:00").toLocaleDateString([], {
                weekday: "short",
                month: "short",
                day: "numeric",
              })}
            </div>
            <div className="my-2 flex items-center gap-2">
              {day.weather_icon && (
                <img
                  src={`https://openweathermap.org/img/wn/${day.weather_icon}.png`}
                  alt={day.weather_description || ""}
                  className="h-9 w-9"
                />
              )}
              <span className="text-xs capitalize text-slate-600 dark:text-slate-300">{day.weather_description}</span>
            </div>
            <div className="flex items-baseline justify-between text-sm">
              <span className="font-bold text-slate-900 dark:text-slate-100">{Math.round(day.temp_max_c)}°</span>
              <span className="text-slate-400">{Math.round(day.temp_min_c)}°</span>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
            <defs>
              <linearGradient id="tempFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#0284c7" stopOpacity={0.25} />
                <stop offset="95%" stopColor="#0284c7" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="time" tick={{ fontSize: 11, fill: "#64748b" }} minTickGap={28} />
            <YAxis tick={{ fontSize: 11, fill: "#64748b" }} unit="°" />
            <Tooltip />
            <Area
              type="monotone"
              dataKey="temp"
              stroke="#0284c7"
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#tempFill)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
