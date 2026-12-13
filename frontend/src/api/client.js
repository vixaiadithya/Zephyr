const API_BASE = import.meta.env.VITE_API_BASE_URL || "/api/v1";

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  if (res.status === 204) return null;

  const contentType = res.headers.get("content-type") || "";
  const isJson = contentType.includes("application/json");
  const data = isJson ? await res.json() : await res.text();

  if (!res.ok) {
    const message =
      (data && data.detail && (data.detail.message || data.detail)) ||
      (typeof data === "string" ? data : "Request failed.");
    const error = new Error(message);
    error.status = res.status;
    error.code = data?.detail?.error_code;
    throw error;
  }

  return data;
}

export const api = {
  searchLocations: (params) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/locations/search?${qs}`);
  },
  getCurrentWeather: (lat, lon) => request(`/weather/current?lat=${lat}&lon=${lon}`),
  getForecast: (lat, lon) => request(`/weather/forecast?lat=${lat}&lon=${lon}`),
  getHistory: (lat, lon, targetDate) =>
    request(`/weather/history?lat=${lat}&lon=${lon}&target_date=${targetDate}`),
  listRequests: () => request("/weather/requests"),
  createRequest: (payload) =>
    request("/weather/requests", { method: "POST", body: JSON.stringify(payload) }),
  updateRequest: (id, payload) =>
    request(`/weather/requests/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  deleteRequest: (id) => request(`/weather/requests/${id}`, { method: "DELETE" }),
  exportUrl: (format, requestId) => {
    const qs = new URLSearchParams({ format, ...(requestId ? { request_id: requestId } : {}) });
    return `${API_BASE}/weather/export?${qs.toString()}`;
  },
};
