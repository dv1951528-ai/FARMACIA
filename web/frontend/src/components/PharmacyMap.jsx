import React, { useEffect, useMemo, useRef, useState } from "react";
import "../pharmacy.css";
import { Crosshair, MapPin, Navigation, Pencil, Plus, Store, Trash2 } from "lucide-react";
import { pharmaciesFor } from "../pharmacies.js";

// MapLibre GL (free, open source) with OpenFreeMap tiles: no account or token needed.
// It is loaded on demand, only when a map is shown, to keep the first page load light.
const style = import.meta.env?.VITE_MAP_STYLE || "https://tiles.openfreemap.org/styles/liberty";
const fallbackCenter = [-102.5528, 23.6345]; // Centro de México [lng, lat]
// Mirrors --success, --warning, --chart-omitted and --primary in tokens.css (MapLibre needs literal colors).
const colors = { available: "#237052", low: "#b7791f", out: "#8d9dad", user: "#2563eb" };
const escapeHtml = (value = "") =>
  String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
// "Few units" only makes sense for one medication; without one, units counts products.
const toneOf = (item, medicationId) =>
  item.units === 0 ? "out" : medicationId && item.units <= 10 ? "low" : "available";
const directions = (item) =>
  `https://www.google.com/maps/dir/?api=1&destination=${item.latitude},${item.longitude}`;

const locale = {
  "NavigationControl.ZoomIn": "Acercar",
  "NavigationControl.ZoomOut": "Alejar",
  "AttributionControl.ToggleAttribution": "Mostrar créditos del mapa",
  "AttributionControl.MapFeedback": "Comentarios sobre el mapa",
  "CooperativeGesturesHandler.WindowsHelpText": "Usa Ctrl + rueda del ratón para hacer zoom",
  "CooperativeGesturesHandler.MacHelpText": "Usa ⌘ + rueda del ratón para hacer zoom",
  "CooperativeGesturesHandler.MobileHelpText": "Usa dos dedos para mover el mapa",
};

let mapPromise;
function loadMapLibre() {
  mapPromise ||= Promise.all([import("maplibre-gl"), import("maplibre-gl/dist/maplibre-gl.css")]).then(
    ([module]) => module.default || module,
  );
  return mapPromise;
}

function useMap(ref, options = {}) {
  const [state, setState] = useState({ map: null, maplibregl: null, error: "" });
  useEffect(() => {
    let cancelled = false;
    let map;
    let observer;
    loadMapLibre()
      .then((maplibregl) => {
        if (cancelled || !ref.current) return;
        const touch = globalThis.matchMedia?.("(pointer: coarse)").matches;
        map = new maplibregl.Map({
          container: ref.current,
          style,
          center: fallbackCenter,
          zoom: 4,
          attributionControl: { compact: true },
          // On phones one finger scrolls the page and two move the map, so the map never traps the scroll.
          cooperativeGestures: touch,
          // 3x screens cost a lot of GPU for no visible gain on a small map.
          pixelRatio: Math.min(globalThis.devicePixelRatio || 1, 2),
          fadeDuration: touch ? 0 : 300,
          maxTileCacheSize: 60,
          locale,
          ...options,
        });
        map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
        // The map may mount inside a dialog or a hidden layout: recompute its size once visible.
        observer = new ResizeObserver(() => map.resize());
        observer.observe(ref.current);
        map.once("load", () => {
          if (cancelled) return;
          // Compact credits open by default and cover the pins on small maps: start them folded behind the ⓘ button.
          ref.current?.querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show");
          setState({ map, maplibregl, error: "" });
        });
      })
      .catch(() => !cancelled && setState((value) => ({ ...value, error: "load-failed" })));
    return () => {
      cancelled = true;
      observer?.disconnect();
      map?.remove();
    };
  }, []);
  return state;
}

const mapErrors = { "load-failed": "No se pudo cargar el mapa. Revisa tu conexión." };

function MapCanvas({ refEl, className, error }) {
  return (
    <div className={`${className} map-shell`}>
      <div ref={refEl} className="map-surface" />
      {error && (
        <div className="map-fallback" role="status">
          <MapPin size={22} strokeWidth={1.5} />
          <span>{mapErrors[error] || mapErrors["load-failed"]}</span>
        </div>
      )}
    </div>
  );
}

const pointFeature = (longitude, latitude, properties = {}) => ({
  type: "Feature",
  geometry: { type: "Point", coordinates: [longitude, latitude] },
  properties,
});
const collection = (features) => ({ type: "FeatureCollection", features });

export default function PharmacyMap({
  pharmacies = [],
  medications = [],
  medicationId,
  onSelectMedication,
  onAdd,
  onEdit,
  onDelete,
  onlyAvailable = false,
}) {
  const container = useRef(null);
  const { map, maplibregl, error: mapError } = useMap(container);
  const popup = useRef(null);
  const listRef = useRef([]);
  const [origin, setOrigin] = useState(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState("");
  const medication = medications.find((item) => item.id === medicationId);
  const list = useMemo(() => {
    const items = pharmaciesFor(pharmacies, medicationId, origin);
    return onlyAvailable ? items.filter((item) => item.units > 0) : items;
  }, [pharmacies, medicationId, origin, onlyAvailable]);
  listRef.current = list;
  const availableCount = list.filter((item) => item.units > 0).length;
  const medicationRef = useRef(medication);
  medicationRef.current = medication;

  function popupHtml(item) {
    const tone = toneOf(item, medicationRef.current?.id);
    const current = medicationRef.current;
    return (
      `<strong>${escapeHtml(item.name)}</strong><br>${escapeHtml(item.address)}<br>` +
      (current
        ? item.units > 0
          ? `<b style="color:${colors[tone]}">${item.units} unidades disponibles</b><br>`
          : '<span style="color:#64748b">Sin existencias</span><br>'
        : `<span style="color:#64748b">${item.products} ${item.products === 1 ? "producto" : "productos"} en existencia</span><br>`) +
      `<a href="${directions(item)}" target="_blank" rel="noopener noreferrer">Cómo llegar</a>`
    );
  }

  function openPopup(item) {
    if (!map || !maplibregl) return;
    popup.current?.remove();
    popup.current = new maplibregl.Popup({ offset: 12, closeButton: true, maxWidth: "260px" })
      .setLngLat([item.longitude, item.latitude])
      .setHTML(popupHtml(item))
      .addTo(map);
  }

  // Sources and layers are created once; later changes only replace the GeoJSON data.
  useEffect(() => {
    if (!map) return;
    map.addSource("pharmacies", { type: "geojson", data: collection([]) });
    map.addSource("origin", { type: "geojson", data: collection([]) });
    map.addLayer({
      id: "pharmacies",
      type: "circle",
      source: "pharmacies",
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 10, ["get", "small"], 16, ["*", 1.5, ["get", "small"]]],
        "circle-color": ["match", ["get", "tone"], "available", colors.available, "low", colors.low, colors.out],
        "circle-stroke-color": "#fff",
        "circle-stroke-width": 2,
        "circle-opacity": 0.95,
      },
    });
    map.addLayer({
      id: "origin",
      type: "circle",
      source: "origin",
      paint: { "circle-radius": 8, "circle-color": colors.user, "circle-stroke-color": "#fff", "circle-stroke-width": 3 },
    });
    const click = (event) => {
      const item = listRef.current.find((entry) => entry.id === event.features?.[0]?.properties?.id);
      if (item) openPopup(item);
    };
    const enter = () => (map.getCanvas().style.cursor = "pointer");
    const leave = () => (map.getCanvas().style.cursor = "");
    map.on("click", "pharmacies", click);
    map.on("mouseenter", "pharmacies", enter);
    map.on("mouseleave", "pharmacies", leave);
    return () => {
      map.off("click", "pharmacies", click);
      map.off("mouseenter", "pharmacies", enter);
      map.off("mouseleave", "pharmacies", leave);
    };
  }, [map]);

  useEffect(() => {
    if (!map) return;
    popup.current?.remove();
    map.getSource("pharmacies")?.setData(
      collection(list.map((item) => pointFeature(item.longitude, item.latitude, {
        id: item.id,
        tone: toneOf(item, medicationId),
        small: item.units > 0 ? 9 : 6,
      }))),
    );
    map.getSource("origin")?.setData(collection(origin ? [pointFeature(origin.longitude, origin.latitude)] : []));
  }, [map, list, origin, medicationId]);

  // Re-frame only when the set of visible places changes, not on every render.
  const framing = list.map((item) => item.id).sort().join("|") + (origin ? `@${origin.latitude},${origin.longitude}` : "");
  useEffect(() => {
    if (!map || !maplibregl) return;
    const points = list.map((item) => [item.longitude, item.latitude]);
    if (origin) points.push([origin.longitude, origin.latitude]);
    if (points.length === 1) map.flyTo({ center: points[0], zoom: 15, essential: true });
    else if (points.length) {
      const bounds = points.reduce((box, point) => box.extend(point), new maplibregl.LngLatBounds(points[0], points[0]));
      map.fitBounds(bounds, { padding: { top: 48, right: 56, bottom: 48, left: 48 }, maxZoom: 15, duration: 600 });
    }
  }, [map, framing]);

  function locate() {
    if (!navigator.geolocation) {
      setLocationError("Tu navegador no permite obtener la ubicación.");
      return;
    }
    setLocating(true);
    setLocationError("");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setOrigin({ latitude: position.coords.latitude, longitude: position.coords.longitude });
        setLocating(false);
      },
      () => {
        setLocationError("No se pudo obtener tu ubicación. Revisa los permisos del navegador.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  function focus(item) {
    if (!map) return;
    map.flyTo({ center: [item.longitude, item.latitude], zoom: 16, essential: true });
    openPopup(item);
  }

  return (
    <section className="pharmacy-map" aria-label="Mapa de farmacias">
      <div className="pharmacy-map-heading">
        <div>
          <h2><MapPin size={20} /> ¿Dónde conseguirlo?</h2>
          <p>
            {medication
              ? availableCount
                ? `${medication.name} está disponible en ${availableCount} ${availableCount === 1 ? "farmacia" : "farmacias"}.`
                : `${medication.name} no tiene existencias registradas en ninguna farmacia.`
              : "Selecciona un medicamento para ver en qué farmacias está disponible."}
          </p>
        </div>
        <div className="pharmacy-map-tools">
          {onSelectMedication && (
            <select
              aria-label="Medicamento a buscar"
              value={medicationId || ""}
              onChange={(event) => onSelectMedication(event.target.value)}
            >
              {!onlyAvailable && <option value="">Todas las farmacias</option>}
              {medications.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} {item.dose} {item.unit}
                </option>
              ))}
            </select>
          )}
          <button className="button secondary" type="button" onClick={locate} disabled={locating}>
            <Crosshair size={17} /> {locating ? "Ubicando…" : "Cerca de mí"}
          </button>
          {onAdd && (
            <button className="button" type="button" onClick={onAdd}>
              <Plus size={17} /> Farmacia
            </button>
          )}
        </div>
      </div>
      {locationError && <p className="pharmacy-map-error" role="alert">{locationError}</p>}
      <div className="pharmacy-map-body">
        <MapCanvas refEl={container} className="pharmacy-map-canvas" error={mapError} />
        <ul className="pharmacy-list">
          {list.length ? (
            list.map((item) => (
              <li key={item.id} className={item.units > 0 ? "" : "is-out"}>
                <button type="button" className="pharmacy-item" onClick={() => focus(item)}>
                  <span className={`pharmacy-dot ${toneOf(item, medicationId)}`} />
                  <span>
                    <strong>{item.name}</strong>
                    <small>{item.address}</small>
                    <small>
                      {medication ? (item.units > 0 ? `${item.units} unidades` : "Sin existencias") : `${item.products} ${item.products === 1 ? "medicamento" : "medicamentos"} con existencias`}
                      {item.distance != null && ` · ${item.distance < 1 ? `${Math.round(item.distance * 1000)} m` : `${item.distance.toFixed(1)} km`}`}
                    </small>
                  </span>
                </button>
                <div className="pharmacy-actions">
                  <a href={directions(item)} target="_blank" rel="noopener noreferrer" title="Cómo llegar" aria-label={`Cómo llegar a ${item.name}`}>
                    <Navigation size={16} />
                  </a>
                  {onEdit && (
                    <button type="button" title="Editar farmacia" aria-label={`Editar ${item.name}`} onClick={() => onEdit(item.source)}>
                      <Pencil size={16} />
                    </button>
                  )}
                  {onDelete && (
                    <button type="button" title="Eliminar farmacia" aria-label={`Eliminar ${item.name}`} onClick={() => onDelete(item.source)}>
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              </li>
            ))
          ) : (
            <li className="pharmacy-empty">
              <Store size={26} strokeWidth={1.5} />
              {pharmacies.length ? "Ninguna farmacia tiene este medicamento." : "Aún no hay farmacias registradas."}
            </li>
          )}
        </ul>
      </div>
      <div className="pharmacy-legend" aria-hidden="true">
        <span><i className="pharmacy-dot available" />Disponible</span>
        <span><i className="pharmacy-dot low" />Pocas unidades</span>
        {!onlyAvailable && <span><i className="pharmacy-dot out" />Sin existencias</span>}
        {origin && <span><i className="pharmacy-dot user" />Tu ubicación</span>}
      </div>
    </section>
  );
}

// Small map used in the pharmacy form: clicking places the pharmacy.
export function LocationPicker({ latitude, longitude, onPick, nearby = [] }) {
  const container = useRef(null);
  const { map, maplibregl, error } = useMap(container);
  const marker = useRef(null);
  const pick = useRef(onPick);
  pick.current = onPick;
  const valid = Number.isFinite(Number(latitude)) && Number.isFinite(Number(longitude)) && latitude !== "" && longitude !== "";
  useEffect(() => {
    if (!map || valid) return;
    // Start near the pharmacies already registered instead of the whole country.
    const points = nearby
      .filter((item) => Number.isFinite(item.latitude) && Number.isFinite(item.longitude))
      .map((item) => [item.longitude, item.latitude]);
    if (points.length === 1) map.jumpTo({ center: points[0], zoom: 14 });
    else if (points.length) {
      const bounds = points.reduce((box, point) => box.extend(point), new maplibregl.LngLatBounds(points[0], points[0]));
      map.fitBounds(bounds, { padding: 24, maxZoom: 15, duration: 0 });
    }
  }, [map]);
  useEffect(() => {
    if (!map) return;
    map.getCanvas().style.cursor = "crosshair";
    const handler = (event) => pick.current(event.lngLat.lat, event.lngLat.lng);
    map.on("click", handler);
    return () => map.off("click", handler);
  }, [map]);
  useEffect(() => {
    if (!map) return;
    if (!valid) {
      marker.current?.remove();
      marker.current = null;
      return;
    }
    const point = [Number(longitude), Number(latitude)];
    marker.current ||= new maplibregl.Marker({ color: colors.available });
    marker.current.setLngLat(point).addTo(map);
    if (!map.getBounds().contains(point) || map.getZoom() < 12) map.flyTo({ center: point, zoom: 15, essential: true });
  }, [map, latitude, longitude, valid]);
  return (
    <div className="location-picker">
      <MapCanvas refEl={container} className="location-picker-canvas" error={error} />
      <small>Haz clic en el mapa para marcar la ubicación de la farmacia.</small>
    </div>
  );
}
