import { useEffect } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";

// Fix default Leaflet marker icon paths in Vite
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

function RecenterMap({ lat, lon }) {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lon], 10, { animate: true });
  }, [lat, lon, map]);
  return null;
}

export default function InteractiveMap({ location }) {
  const lat = location?.lat ?? 51.5074;
  const lon = location?.lon ?? -0.1278;
  const label = location?.name || "London";

  return (
    <section className="flex h-full min-h-[300px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-colors duration-200 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Spatial Context</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lat.toFixed(4)}, {lon.toFixed(4)}
          </p>
        </div>
        <span className="rounded-full bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-700 dark:bg-sky-900/40 dark:text-sky-300">
          OpenStreetMap
        </span>
      </div>
      <div className="flex-1">
        <MapContainer center={[lat, lon]} zoom={10} className="h-full min-h-[260px] w-full">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <RecenterMap lat={lat} lon={lon} />
          <Marker position={[lat, lon]}>
            <Popup>
              <strong>{label}</strong>
              <br />
              {lat.toFixed(4)}, {lon.toFixed(4)}
            </Popup>
          </Marker>
        </MapContainer>
      </div>
    </section>
  );
}
