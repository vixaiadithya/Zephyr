import assert from "node:assert/strict";
import test from "node:test";
import { api } from "../src/api/client.js";

const fixtures = {
  json: {
    contentType: "application/json",
    body: JSON.stringify([{ request_id: "saved-request" }]),
  },
  csv: {
    contentType: "text/csv",
    body: "request_id,location\r\nsaved-request,Chennai\r\n",
  },
  pdf: {
    contentType: "application/pdf",
    body: "%PDF-1.7\nsynthetic test document",
  },
};

test("JSON, CSV and PDF exports support all-requests and individual-request scopes", async (t) => {
  const calls = [];
  const signal = new AbortController().signal;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push({ url, options });
    const format = new URL(url, "https://zephyr.test").searchParams.get("format");
    const fixture = fixtures[format];
    return new Response(fixture.body, {
      headers: { "Content-Type": fixture.contentType },
    });
  });

  for (const requestId of [undefined, "saved-request"]) {
    for (const format of ["json", "csv", "pdf"]) {
      const file = await api.exportFile(format, requestId, signal);
      assert.equal(file.type, fixtures[format].contentType);
    }
  }

  assert.equal(calls.length, 6);
  for (let index = 0; index < calls.length; index += 1) {
    const requestId = index < 3 ? undefined : "saved-request";
    const format = ["json", "csv", "pdf"][index % 3];
    const { url, options } = calls[index];
    const parsed = new URL(url, "https://zephyr.test");
    assert.equal(parsed.pathname, "/api/v1/weather/export");
    assert.equal(parsed.searchParams.get("format"), format);
    assert.equal(parsed.searchParams.has("request_id"), Boolean(requestId));
    if (requestId) assert.equal(parsed.searchParams.get("request_id"), requestId);
    assert.equal(options.signal, signal);
    assert.equal(options.method, undefined);
  }
});
