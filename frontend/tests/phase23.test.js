import assert from "node:assert/strict";
import test from "node:test";
import { uniqueLocations } from "../src/utils/locations.js";

const paris = Object.freeze({
  name: "Paris",
  state: "Île-de-France",
  country: "FR",
  lat: 48.8588897,
  lon: 2.3200410217200766,
});
const otherParis = { ...paris, lat: 48.8534951, lon: 2.3483915 };

test("three identical Paris results keep only the first original entry", () => {
  const results = uniqueLocations([paris, { ...paris }, { ...paris }]);
  assert.equal(results.length, 1);
  assert.equal(results[0], paris);
});

test("distinct coordinates survive even when displayed coordinates round alike", () => {
  const locations = [paris, otherParis, { ...paris, lat: 48.8588898 }, { ...paris, lon: 2.3200411 }];
  assert.deepEqual(uniqueLocations(locations), locations);
});

test("country distinguishes same-name results", () => {
  const locations = [paris, { ...paris, country: "US" }];
  assert.deepEqual(uniqueLocations(locations), locations);
});

test("different states or regions distinguish otherwise identical results", () => {
  const locations = [paris, { ...paris, state: "Texas" }, { ...paris, state: null, region: "Kentucky" }];
  assert.deepEqual(uniqueLocations(locations), locations);
});

test("case and surrounding whitespace do not create new suggestions", () => {
  const duplicate = { ...paris, name: " PARIS ", state: " île-DE-france ", country: " fr " };
  assert.deepEqual(uniqueLocations([paris, duplicate]), [paris]);
});

test("an empty response yields no suggestions", () => {
  assert.deepEqual(uniqueLocations([]), []);
});

test("missing, null and blank states match without hiding named states or other cities", () => {
  const missing = { name: paris.name, country: paris.country, lat: paris.lat, lon: paris.lon };
  const other = { ...missing, name: "Paris Centre" };
  const locations = [missing, { ...missing, state: null }, { ...missing, state: " " }, paris, other];
  assert.deepEqual(uniqueLocations(locations), [missing, paris, other]);
});

test("unique suggestions keep API order without changing the source array", () => {
  const texas = { name: "Paris", state: "Texas", country: "US", lat: 33.6617962, lon: -95.555513 };
  const kentucky = { name: "Paris", state: "Kentucky", country: "US", lat: 38.2097987, lon: -84.2529869 };
  const locations = Object.freeze([paris, otherParis, texas, kentucky, { ...paris }]);
  assert.deepEqual(uniqueLocations(locations), [paris, otherParis, texas, kentucky]);
});
