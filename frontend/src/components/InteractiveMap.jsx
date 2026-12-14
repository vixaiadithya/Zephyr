import { useEffect, useRef, useState } from "react";
import { Crosshair, Map as MapIcon } from "lucide-react";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import ConditionIcon from "./ConditionIcon";
import "./map.css";

const defaultZoom = 10;
const markerIcon = L.divIcon({
  className: "weather-marker",
  iconSize: [44, 44],
  iconAnchor: [22, 38],
  popupAnchor: [0, -32],
});

function centerMap(map, location) {
  map.closePopup();
  map.stop().setView([location.lat, location.lon], defaultZoom, { animate: false });
}

function MapView({ location }) {
  const map = useMap();

  useEffect(() => {
    const container = map.getContainer();
    container.setAttribute("aria-labelledby", "map-title");
    const observer = new ResizeObserver(() => map.invalidateSize({ pan: true, animate: false }));
    observer.observe(container);
    return () => observer.disconnect();
  }, [map]);

  useEffect(() => {
    centerMap(map, location);
  }, [map, location]);

  return null;
}

function MapTiles() {
  const layer = useRef(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  return (
    <>
      <TileLayer
        ref={layer}
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        eventHandlers={{
          loading: () => {
            setLoading(true);
            setFailed(false);
          },
          load: () => setLoading(false),
          tileerror: () => setFailed(true),
        }}
      />
      {(loading || failed) && (
        <div
          role="status"
          className="map-status absolute right-2 bottom-7 z-[1000] flex items-center gap-2 rounded-control border border-line bg-raised pl-3 text-label shadow-panel"
          onClick={(event) => event.stopPropagation()}
        >
          {failed ? (
            <>
              Tiles unavailable
              <button type="button" className="btn" onClick={() => layer.current.redraw()}>Retry</button>
            </>
          ) : <span className="py-2 pr-3">Loading map…</span>}
        </div>
      )}
    </>
  );
}

function WeatherMarker({ location, current }) {
  const map = useMap();
  const popup = useRef(null);
  const { data: weather, refreshing, refreshError, loading } = current;

  useEffect(() => {
    function fitPopup() {
      if (popup.current?.isOpen()) popup.current.update();
    }
    map.on("resize", fitPopup);
    return () => map.off("resize", fitPopup);
  }, [map]);

  const label = [location.name, location.country || weather?.country].filter(Boolean).join(", ");

  return (
    <Marker
      icon={markerIcon}
      position={[location.lat, location.lon]}
      title={`Weather for ${label}`}
    >
      <Popup ref={popup} minWidth={144} maxWidth={154} maxHeight={180} autoPanPaddingTopLeft={[58, 10]} autoPanPaddingBottomRight={[8, 24]}>
        <div role="status" className="pr-6">
          <strong className="block text-sm">{label}</strong>
          {weather ? (
            <>
              <div className="mt-2 flex items-center gap-2">
                <ConditionIcon weather={weather} compact />
                <span className="text-2xl font-bold tabular-nums">{Math.round(weather.temperature_c)}°C</span>
              </div>
              <span className="mt-1 block text-label text-secondary first-letter:uppercase">
                {weather.weather_description || weather.weather_main}
              </span>
              {refreshing && <span className="text-muted">Refreshing…</span>}
              {refreshError && <span className="text-warning">Last successful reading</span>}
            </>
          ) : (
            <span className="mt-2 block text-label text-muted">
              {loading ? "Loading weather…" : "Weather unavailable"}
            </span>
          )}
        </div>
      </Popup>
    </Marker>
  );
}

export default function InteractiveMap({ location, current }) {
  const map = useRef(null);
  const { lat, lon } = location;

  function handleMapKey(event) {
    if (event.key === "Escape") {
      map.current.closePopup();
      if (event.target.closest(".leaflet-popup")) {
        event.currentTarget.querySelector(".weather-marker")?.focus({ preventScroll: true });
      }
    }
    if (event.key === " " && event.target.matches('[role="button"]')) {
      event.preventDefault();
      if (!event.repeat) event.target.click();
    }
  }

  return (
    <section aria-labelledby="map-title" className="panel flex h-full flex-col gap-3 p-3 sm:p-4">
      <div className="flex items-center justify-between gap-2 px-1 pt-1">
        <div>
          <h2 id="map-title" className="section-heading flex items-center gap-2">
            <MapIcon aria-hidden="true" className="h-5 w-5 text-accent" />
            Location map
          </h2>
          <span className="text-label tabular-nums text-muted">
            {lat.toFixed(4)}, {lon.toFixed(4)}
          </span>
        </div>
        <button
          type="button"
          className="btn btn-icon sm:w-auto sm:px-3"
          aria-label={`Recenter map on ${location.name}`}
          title="Recenter map"
          onClick={() => centerMap(map.current, location)}
        >
          <Crosshair aria-hidden="true" className="h-5 w-5 text-accent" />
          <span className="hidden sm:inline">Recenter</span>
        </button>
      </div>
      <div onKeyDown={handleMapKey} className="relative min-h-[clamp(17rem,42svh,21rem)] flex-1 overflow-hidden sm:min-h-80 rounded-tile border border-line">
        <MapContainer
          ref={map}
          center={[lat, lon]}
          zoom={defaultZoom}
          fadeAnimation={false}
          zoomAnimation={!window.matchMedia("(prefers-reduced-motion: reduce)").matches}
          markerZoomAnimation={!window.matchMedia("(prefers-reduced-motion: reduce)").matches}
          className="absolute inset-0 h-full w-full"
        >
          <MapView location={location} />
          <MapTiles />
          <WeatherMarker key={`${lat},${lon},${location.name}`} location={location} current={current} />
        </MapContainer>
      </div>
    </section>
  );
}
