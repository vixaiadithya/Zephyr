const API_BASE = import.meta.env?.VITE_API_BASE_URL || "/api/v1";

function errorMessage(data, status) {
  const detail = data?.detail;
  if (Array.isArray(detail)) {
    const messages = detail
      .filter((item) => typeof item?.msg === "string")
      .map(({ loc, msg }) => {
        const field = Array.isArray(loc) ? loc.slice(1).join(".").replaceAll("_", " ") : "";
        return field ? `${field}: ${msg}` : msg;
      });
    if (messages.length) return messages.join(" ");
  }

  const message = detail?.message ?? detail ?? data?.message ?? data;
  if (typeof message === "string" && message.trim() && !message.trimStart().startsWith("<")) {
    return message;
  }
  return `Request failed (HTTP ${status}).`;
}

async function fetchResponse(url, options = {}) {
  let res;
  try {
    res = await fetch(url, {
      ...options,
      headers: options.body ? { "Content-Type": "application/json" } : undefined,
    });
  } catch (err) {
    if (err.name === "AbortError") throw err;
    throw new Error("Could not reach the weather service. Check your connection and try again.", { cause: err });
  }

  if (res.ok) return res;

  const detail = await readBody(res);
  const error = new Error(errorMessage(detail, res.status));
  error.status = res.status;
  error.code = detail?.detail?.error_code;
  throw error;
}

async function readBody(res) {
  const type = res.headers.get("content-type") || "";
  if (!type.includes("application/json") && !type.includes("+json")) return res.text();
  return res.json().catch((err) => {
    if (err.name === "AbortError") throw err;
    return null;
  });
}

async function request(path, { validate, ...options } = {}) {
  const res = await fetchResponse(`${API_BASE}${path}`, options);
  if (options.method === "DELETE") {
    if (res.status === 204) return null;
    throw new Error("The server did not confirm deletion. Reload saved requests before retrying.");
  }

  const data = await readBody(res);
  if (!data || typeof data !== "object" || (validate && !validate(data))) {
    throw new Error("The weather service returned an invalid response. Please try again.");
  }
  return data;
}

function hasCoordinates(value) {
  return Number.isFinite(value?.lat) && Number.isFinite(value?.lon);
}

function hasMeasurement(value) {
  return Number.isFinite(value?.temperature_c) && Number.isFinite(Date.parse(value.recorded_at));
}

function isSavedRequest(value) {
  return Boolean(value?.id) && typeof value.location_name === "string" &&
    Number.isFinite(value.latitude) && Number.isFinite(value.longitude) &&
    Number.isFinite(Date.parse(value.created_at)) && Number.isFinite(Date.parse(value.start_date)) &&
    Number.isFinite(Date.parse(value.end_date)) && typeof value.request_type === "string" &&
    Array.isArray(value.records) && value.records.every((record) =>
      hasMeasurement(record) && Boolean(record.id) && Number.isFinite(Date.parse(record.retrieved_at))
    );
}

export const api = {
  searchLocations: (params, signal) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/locations/search?${qs}`, {
      signal,
      validate: (locations) => Array.isArray(locations) && locations.every(hasCoordinates),
    });
  },
  getCurrentWeather: (lat, lon, signal) =>
    request(`/weather/current?lat=${lat}&lon=${lon}`, {
      signal,
      validate: (weather) => hasCoordinates(weather) && hasMeasurement(weather),
    }),
  getForecast: async (lat, lon, signal) => {
    const forecast = await request(`/weather/forecast?lat=${lat}&lon=${lon}`, {
      signal,
      validate: ({ days }) => Array.isArray(days) && days.every((day) =>
        typeof day?.date === "string" && Array.isArray(day.entries) && day.entries.every(hasMeasurement)
      ),
    });
    if (!forecast.days.some((day) => day.entries.length)) {
      throw new Error("No forecast entries are available for this location.");
    }
    return forecast;
  },
  getHistory: (lat, lon, targetDate, signal) =>
    request(`/weather/history?lat=${lat}&lon=${lon}&target_date=${targetDate}`, {
      signal,
      validate: (result) => Array.isArray(result.data),
    }),
  listRequests: (signal) => request("/weather/requests", {
    signal,
    validate: (rows) => Array.isArray(rows) && rows.every(isSavedRequest),
  }),
  getRequest: (id, signal) => request(`/weather/requests/${id}`, {
    signal,
    validate: (row) => isSavedRequest(row) && row.id === id,
  }),
  createRequest: (payload) => request("/weather/requests", {
    method: "POST",
    body: JSON.stringify(payload),
    validate: (row) => isSavedRequest(row) && row.request_type === payload.request_type,
  }),
  renameRequest: async (saved, name) => {
    // A PUT for current weather replaces the original observation, even for a label edit.
    if (!["forecast", "historical"].includes(saved.request_type)) {
      throw new Error("This request cannot be renamed without replacing its observations.");
    }
    const updated = await api.updateRequest(saved.id, { location_name: name });
    if (updated.id !== saved.id || updated.request_type !== saved.request_type || updated.location_name !== name) {
      throw new Error("The server did not confirm the new label. Reload saved requests.");
    }
    return updated;
  },
  updateRequest: (id, payload) =>
    request(`/weather/requests/${id}`, { method: "PUT", body: JSON.stringify(payload), validate: isSavedRequest }),
  refreshCurrentRequest: async (saved) => {
    if (saved.request_type !== "current") throw new Error("Only current weather can be refreshed.");
    // An empty update refreshes current observations without changing the stored type.
    return api.updateRequest(saved.id, {});
  },
  deleteRequest: (id) => request(`/weather/requests/${id}`, { method: "DELETE" }),
  async exportFile(format, requestId, signal) {
    const res = await fetchResponse(api.exportUrl(format, requestId), { signal });
    const expected = { json: "application/json", csv: "text/csv", pdf: "application/pdf" };
    const file = await res.blob();
    let valid = file.type.split(";")[0] === expected[format];
    if (valid && format === "json") {
      const rows = await new Response(file).json().catch(() => null);
      valid = Array.isArray(rows) && rows.every((row) => row?.request_id && (!requestId || row.request_id === requestId));
    } else if (valid) {
      const signature = await file.slice(0, 48).text();
      valid = signature.startsWith(format === "pdf" ? "%PDF-" : "request_id,");
    }
    if (!valid) {
      throw new Error("The server returned an invalid export file.");
    }
    return file;
  },
  exportUrl: (format, requestId) => {
    const qs = new URLSearchParams({ format, ...(requestId ? { request_id: requestId } : {}) });
    return `${API_BASE}/weather/export?${qs.toString()}`;
  },
};
