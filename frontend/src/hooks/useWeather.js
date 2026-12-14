import { useEffect, useState } from "react";

export default function useWeather(location, fetchWeather) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!location) return;
    const controller = new AbortController();
    const { signal } = controller;

    async function load() {
      try {
        const data = await fetchWeather(location.lat, location.lon, signal);
        if (!signal.aborted) setResult({ location, data, fetchedAt: new Date().toISOString() });
      } catch (err) {
        if (signal.aborted) return;
        setResult((previous) => previous?.location === location && previous.data
          ? { ...previous, refreshing: false, refreshError: err.message }
          : { location, error: err.message });
      }
    }

    load();
    return () => controller.abort();
  }, [location, fetchWeather, attempt]);

  function retry() {
    setResult(active?.data ? { ...active, refreshing: true, refreshError: null } : null);
    setAttempt((previous) => previous + 1);
  }

  // Hide the previous location's result even before the new effect runs.
  const active = result?.location === location ? result : null;
  return { ...active, loading: Boolean(location && !active), retry };
}
