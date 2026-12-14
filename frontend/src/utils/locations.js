function normalize(value) {
  return value?.trim().replace(/\s+/g, " ").toLowerCase() ?? "";
}

export function uniqueLocations(locations) {
  const seen = new Set();
  return locations.filter(({ name, state, region, country }) => {
    const key = JSON.stringify([
      normalize(name),
      normalize(state) || normalize(region),
      normalize(country),
    ]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
