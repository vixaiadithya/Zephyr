import assert from "node:assert/strict";
import test from "node:test";
import { api } from "../src/api/client.js";
import { storedTime } from "../src/utils/weatherRequests.js";

test("saved times keep the stored offset without a browser timezone conversion", () => {
  assert.equal(storedTime("2026-12-14T00:15:00+05:30"), "2026-12-14 · 00:15:00 UTC+05:30");
  assert.equal(storedTime("2026-12-13T23:30:00-05:00"), "2026-12-13 · 23:30:00 UTC-05:00");
  assert.equal(storedTime("2026-12-14T00:00:00Z"), "2026-12-14 · 00:00:00 UTC");
  assert.match(storedTime("2026-12-14T00:00:00"), /zone unknown/);
});

test("current label edits never reach the destructive PUT endpoint", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", () => assert.fail("Unexpected update"));
  await assert.rejects(api.renameRequest({ request_type: "current" }, "Chennai"), /cannot be renamed/);
  assert.equal(fetch.mock.callCount(), 0);
});

test("forecast and historical edits send only the label and surface failed writes", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 409 }));
  for (const type of ["forecast", "historical"]) {
    await assert.rejects(api.renameRequest({ id: "id", request_type: type }, "Chennai"), { status: 409 });
    const [url, options] = fetch.mock.calls.at(-1).arguments;
    assert.equal(url, "/api/v1/weather/requests/id");
    assert.equal(options.method, "PUT");
    assert.deepEqual(JSON.parse(options.body), { location_name: "Chennai" });
  }
});

test("only the documented empty 204 response confirms deletion", async (t) => {
  t.mock.method(globalThis, "fetch", async () => Response.json({}));
  await assert.rejects(api.deleteRequest("id"), /did not confirm deletion/);
});

test("unsuccessful or malformed exports are never offered as downloads", async (t) => {
  const replies = [
    Response.json({ detail: "Export unavailable" }, { status: 503 }),
    new Response("[", { headers: { "Content-Type": "application/json" } }),
    new Response("<html>Unavailable</html>", { headers: { "Content-Type": "application/pdf" } }),
    new Response("", { headers: { "Content-Type": "text/csv" } }),
  ];
  t.mock.method(globalThis, "fetch", async () => replies.shift());
  await assert.rejects(api.exportFile("json"), /Export unavailable/);
  for (const format of ["json", "pdf", "csv"]) {
    await assert.rejects(api.exportFile(format), /invalid export/);
  }
});
