export default function PMAcceleratorInfo() {
  return (
    <footer className="border-t border-line py-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-secondary">Zephyr &amp; PM Accelerator</h2>
          <p className="mt-1.5 max-w-2xl text-label leading-relaxed text-secondary">
            Zephyr is built for the Product Manager Accelerator (PM Accelerator) technical assessment.
            PM Accelerator helps aspiring and current product managers build real-world products from
            discovery through engineering delivery. Saved weather records are stored in Supabase PostgreSQL.
          </p>
        </div>
        <div className="text-label text-muted lg:text-right">
          <p>Weather by OpenWeather · Metric (°C)</p>
          <p>Maps by Leaflet &amp; OpenStreetMap</p>
        </div>
      </div>
    </footer>
  );
}
