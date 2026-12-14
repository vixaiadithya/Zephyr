function normalize(value) {
  return value?.trim().toLowerCase() ?? "";
}

export function uniqueLocations(locations) {
  const seen = new Set();
  return locations.filter(({ name, state, region, country, lat, lon }) => {
    const key = JSON.stringify([normalize(name), normalize(state ?? region), normalize(country), lat, lon]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
