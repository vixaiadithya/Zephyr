export default function PMAcceleratorInfo() {
  return (
    <footer className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-colors duration-200 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">
            PM Accelerator Assessment
          </p>
          <h3 className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">About Zephyr &amp; PM Accelerator</h3>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            Zephyr is built for the Product Manager Accelerator (PM Accelerator) technical assessment.
            PM Accelerator helps aspiring and current product managers build real-world products from
            discovery through engineering delivery. All weather data is sourced live from OpenWeather
            and persisted in Supabase PostgreSQL.
          </p>
        </div>
        <div className="text-right text-xs text-slate-400 dark:text-slate-500">
          <p>Provider: OpenWeather (Metric °C)</p>
          <p>Maps: Leaflet + OpenStreetMap</p>
        </div>
      </div>
    </footer>
  );
}
