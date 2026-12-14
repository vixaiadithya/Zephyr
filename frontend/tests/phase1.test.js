import assert from "node:assert/strict";
import test from "node:test";
import { api } from "../src/api/client.js";
import { utcDate, validateRequestDates } from "../src/utils/weatherRequests.js";
import { forecastOffset, formatForecastTime, formatObservationTime } from "../src/utils/weatherTime.js";

test("forecast and historical refresh attempts cannot send a PUT", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", () => assert.fail("Unexpected network request"));
  for (const request_type of ["forecast", "historical"]) {
    await assert.rejects(api.refreshCurrentRequest({ request_type }), /Only current weather/);
  }
  assert.equal(fetch.mock.callCount(), 0);
});

test("current refresh leaves the stored request type and metadata untouched", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 404 }));
  await assert.rejects(api.refreshCurrentRequest({ id: "id", request_type: "current" }), { status: 404 });
  const [url, options] = fetch.mock.calls[0].arguments;
  assert.equal(url, "/api/v1/weather/requests/id");
  assert.equal(options.method, "PUT");
  assert.deepEqual(JSON.parse(options.body), {});
});

test("current and historical requests are single UTC dates", () => {
  const today = utcDate();
  assert.equal(validateRequestDates("current", today, today), "");
  assert.ok(validateRequestDates("current", utcDate(-1), today));
  assert.ok(validateRequestDates("current", utcDate(-1), utcDate(-1)));
  assert.equal(validateRequestDates("historical", utcDate(-1), utcDate(-1)), "");
  assert.ok(validateRequestDates("historical", utcDate(1), utcDate(1)));
  assert.ok(validateRequestDates("historical", utcDate(-1), today));
  assert.ok(validateRequestDates("historical", "", ""));
  assert.ok(validateRequestDates("historical", "2025-02-29", "2025-02-29"));
});

test("forecast ranges must be ordered and covered by the destination forecast", () => {
  const dates = [utcDate(), utcDate(1), utcDate(2)];
  assert.equal(validateRequestDates("forecast", dates[0], dates[2], dates), "");
  assert.equal(validateRequestDates("forecast", dates[1], dates[1], dates), "");
  assert.ok(validateRequestDates("forecast", dates[2], dates[1], dates));
  assert.ok(validateRequestDates("forecast", utcDate(-1), dates[2], dates));
  assert.ok(validateRequestDates("forecast", dates[0], utcDate(3), dates));
  assert.ok(validateRequestDates("forecast", dates[0], dates[1], []));
});

test("forecast labels preserve destination weekday, hour and minutes across UTC midnight", () => {
  const formatter = new Intl.DateTimeFormat(undefined, {
    timeZone: "UTC", weekday: "short", hour: "2-digit", minute: "2-digit",
  });
  for (const iso of ["2026-12-11T02:30:00+05:30", "2026-12-10T21:00:00-05:00", "2026-12-11T00:00:00Z"]) {
    const expected = formatter.format(new Date(iso.slice(0, 19) + "Z"));
    assert.equal(formatForecastTime(iso), expected);
  }
});

test("UTC observation times use the forecast offset when available", () => {
  assert.equal(forecastOffset("2026-12-11T02:30:00+05:30"), 330);
  assert.equal(forecastOffset("2026-12-10T21:00:00-05:00"), -300);
  assert.equal(forecastOffset("2026-12-11T00:00:00Z"), 0);
  assert.equal(forecastOffset(), null);
  assert.equal(formatObservationTime("2026-12-10T21:00:00Z", 330, true),
    formatObservationTime("2026-12-11T02:30:00Z", null, true));
});

test("FastAPI validation arrays, provider codes and plain errors stay readable", async (t) => {
  const replies = [
    Response.json({ detail: [
      { loc: ["body", "start_date"], msg: "Field required" },
      { loc: ["body"], msg: "Invalid range" },
    ] }, { status: 422 }),
    Response.json({ detail: { error_code: "SUBSCRIPTION_RESTRICTED", message: "Unavailable" } }, { status: 403 }),
    Response.json({ detail: "Weather request not found." }, { status: 404 }),
    new Response("<html>Error</html>", { status: 502 }),
  ];
  t.mock.method(globalThis, "fetch", async () => replies.shift());
  await assert.rejects(api.listRequests(), { status: 422, message: "start date: Field required Invalid range" });
  await assert.rejects(api.listRequests(), { status: 403, code: "SUBSCRIPTION_RESTRICTED", message: "Unavailable" });
  await assert.rejects(api.listRequests(), { status: 404, message: "Weather request not found." });
  await assert.rejects(api.listRequests(), { status: 502, message: "Request failed (HTTP 502)." });
});

test("malformed responses cannot masquerade as an empty list", async (t) => {
  const replies = [
    new Response("{", { headers: { "Content-Type": "application/json" } }),
    Response.json({}),
    Response.json([]),
  ];
  t.mock.method(globalThis, "fetch", async () => replies.shift());
  await assert.rejects(api.listRequests(), /invalid response/);
  await assert.rejects(api.listRequests(), /invalid response/);
  assert.deepEqual(await api.listRequests(), []);
});
