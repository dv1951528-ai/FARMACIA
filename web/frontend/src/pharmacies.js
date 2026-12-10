// Pure helpers for the pharmacy map, kept apart from Leaflet so they can be tested in Node.
export function distanceKm(a, b) {
  const rad = (value) => (value * Math.PI) / 180;
  const dLat = rad(b.latitude - a.latitude);
  const dLng = rad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

// Returns the pharmacies with the units of the chosen medication (or the number of
// stocked products when none is chosen), ordered: in stock first, then nearest, then by name.
export function pharmaciesFor(pharmacies, medicationId, origin = null) {
  return pharmacies
    .filter((item) => Number.isFinite(item.latitude) && Number.isFinite(item.longitude))
    .map((item) => {
      const stock = item.stock || {};
      const products = Object.values(stock).filter((units) => units > 0).length;
      return {
        ...item,
        source: item,
        products,
        units: medicationId ? Number(stock[medicationId]) || 0 : products,
        distance: origin ? distanceKm(origin, item) : null,
      };
    })
    .sort(
      (a, b) =>
        (b.units > 0) - (a.units > 0) ||
        (a.distance ?? 0) - (b.distance ?? 0) ||
        a.name.localeCompare(b.name, "es"),
    );
}
