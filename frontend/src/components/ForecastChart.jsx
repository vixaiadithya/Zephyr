import { useMemo, useState } from "react";
import {
  Area, Bar, CartesianGrid, ComposedChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { ChartSpline } from "lucide-react";
import { formatForecastTime } from "../utils/weatherTime";

const temperature = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });

function ForecastTooltip({ active, payload }) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;

  return (
    <div role="status" className="rounded-control border border-line bg-raised p-2 text-label sm:p-3 tabular-nums shadow-raised">
      <p className="recharts-tooltip-label font-semibold">{point.time}</p>
      <p className="text-weather-temp">Temperature {temperature.format(point.temp)}°C</p>
      <p className="text-weather-wind">
        Precipitation {point.chance == null ? "unavailable" : `${point.chance}%`}
      </p>
    </div>
  );
}

function ForecastInsights({ points }) {
  const warmest = points.reduce((a, b) => b.temp > a.temp ? b : a);
  const coolest = points.reduce((a, b) => b.temp < a.temp ? b : a);
  const peak = points.reduce((a, b) => (b.chance ?? -1) > (a.chance ?? -1) ? b : a);
  const insights = [
    { label: "Warmest", value: `${temperature.format(warmest.temp)}°C`, time: warmest.time },
    { label: "Coolest", value: `${temperature.format(coolest.temp)}°C`, time: coolest.time },
    {
      label: "Peak chance",
      value: peak.chance == null ? "—" : `${peak.chance}%`,
      time: peak.chance == null ? "Unavailable" : peak.chance > 0 ? peak.time : "",
    },
  ];

  return (
    <dl className="mt-3 grid grid-cols-3 gap-1 border-t border-divider pt-3 sm:mt-4 sm:gap-2 sm:pt-4 tabular-nums">
      {insights.map(({ label, value, time }) => (
        <div key={label}>
          <dt className="text-xs leading-5 text-muted sm:text-label">{label}</dt>
          <dd className="text-base font-bold sm:text-metric">
            {value}
            <span className="block text-xs font-medium leading-5 text-secondary sm:text-label">{time}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

export default function ForecastChart({ entries, period, zone }) {
  const [precipitation, setPrecipitation] = useState(false);
  const [tooltipDismissed, setTooltipDismissed] = useState(false);
  const points = useMemo(() => entries.map((entry) => ({
    time: formatForecastTime(entry.recorded_at),
    temp: entry.temperature_c,
    chance: entry.pop_pct ?? null,
  })), [entries]);

  const missing = points.filter((point) => point.chance == null);
  const title = precipitation ? "Precipitation chance" : "Temperature trend";
  const unit = precipitation ? "%" : "°C";

  return (
    <div id="forecast-chart" className="panel flex flex-col p-3 sm:p-panel lg:col-span-7">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="section-heading flex items-center gap-2">
          <ChartSpline className="h-5 w-5 text-weather-temp" aria-hidden="true" />
          {title}
        </h2>
        <div className="grid w-full grid-cols-2 gap-1 rounded-control bg-subtle p-1 sm:w-auto" role="group" aria-label="Chart metric">
          {["Temperature", "Precipitation"].map((label) => (
            <button
              key={label}
              type="button"
              aria-pressed={precipitation === (label === "Precipitation")}
              onClick={() => setPrecipitation(label === "Precipitation")}
              className="min-h-control rounded-control px-2 text-label font-semibold text-secondary hover:text-accent aria-pressed:bg-surface aria-pressed:text-accent aria-pressed:shadow-panel"
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <p className="section-note" role="status">{period} · {zone} · 3-hourly · {unit}</p>
      {precipitation && missing.length === points.length ? (
        <p role="status" className="empty-state min-h-52 grow">Precipitation probabilities unavailable for this period.</p>
      ) : (
        <div
          className="forecast-plot mt-3 h-52 w-full flex-auto touch-pan-y sm:mt-4 sm:h-60"
          onFocus={() => setTooltipDismissed(false)}
          onBlur={() => setTooltipDismissed(true)}
          onPointerMove={tooltipDismissed ? () => setTooltipDismissed(false) : undefined}
          onPointerDown={() => setTooltipDismissed(false)}
          onKeyDown={({ key }) => {
            if (key === "Escape") setTooltipDismissed(true);
            if (key === "ArrowLeft" || key === "ArrowRight") setTooltipDismissed(false);
          }}
        >
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              key={`${period}-${unit}`}
              accessibilityLayer
              aria-label={`${title}, ${unit}. ${period}, ${zone}. Use the left and right arrows to explore.`}
              data={points}
              margin={{ top: 12, right: 26, left: -8, bottom: 0 }}
            >
              <CartesianGrid vertical={false} strokeDasharray="3 4" stroke="var(--divider)" />
              <XAxis
                dataKey="time"
                tick={{ fontSize: 12, fill: "var(--muted)" }}
                interval="preserveStartEnd"
                minTickGap={14}
                tickMargin={8}
                tickLine={false}
                axisLine={{ stroke: "var(--line)" }}
              />
              <YAxis
                width={52}
                domain={precipitation ? [0, 100] : ["auto", "auto"]}
                tick={{ fontSize: 12, fill: "var(--muted)" }}
                tickLine={false}
                axisLine={false}
                unit={precipitation ? "%" : "°"}
              />
              {/* Reset Recharts' Escape dismissal on the next interaction. */}
              <Tooltip
                key={tooltipDismissed}
                active={tooltipDismissed ? false : undefined}
                isAnimationActive={false}
                filterNull={false}
                cursor={{ stroke: "var(--outline)", strokeDasharray: "4 4", fill: "var(--subtle)" }}
                content={<ForecastTooltip />}
              />
              {precipitation ? (
                <Bar
                  dataKey="chance"
                  fill="var(--weather-wind)"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={36}
                  isAnimationActive={false}
                />
              ) : (
                <Area
                  type="monotone"
                  baseValue="dataMin"
                  dataKey="temp"
                  isAnimationActive={false}
                  stroke="var(--weather-temp)"
                  dot={points.length <= 8 ? { r: 3, fill: "var(--weather-temp)" } : false}
                  activeDot={{ stroke: "var(--surface)", fill: "var(--weather-temp)" }}
                  strokeWidth={2.5}
                  fillOpacity={0.08}
                  fill="var(--weather-temp)"
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
      {precipitation && missing.length > 0 && missing.length < points.length && (
        <p className="section-note">Missing probabilities for {missing.map((point) => point.time).join(", ")}.</p>
      )}
      <ForecastInsights points={points} />
    </div>
  );
}
