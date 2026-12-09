import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Layers, LocateFixed, Maximize2, Navigation } from 'lucide-react';

const MUMBAI_CENTER = [19.22, 72.82];

const CATEGORY_COLORS = {
  'Famous food places': '#f4775b',
  Nightlife: '#6d4aff',
  'Play zones and entertainment': '#1b998b',
  'Cafes and restaurants': '#d97706',
  'Resorts and staycations': '#0f766e',
  'Places and tourist attractions': '#14213d',
};

const TILE_LAYERS = {
  osm: {
    label: 'OpenStreetMap',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
  },
  topo: {
    label: 'OpenTopoMap',
    url: 'https://tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors, SRTM | OpenTopoMap',
  },
};

function getCoords(place) {
  const coords = place?.coordinates?.coordinates;
  if (!Array.isArray(coords) || coords.length < 2) return null;
  const lng = Number(coords[0]);
  const lat = Number(coords[1]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return [lat, lng];
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export default function LiveMap({
  places = [],
  itineraryStops = [],
  selectedPlaceId = null,
  userLocation = null,
  height = 480,
  pickMode = false,
  pickedCoords = null,
  onPickCoords = null,
  onSelectPlace = null,
  onAddToItinerary = null,
  onLocateMe = null,
  savedIds = new Set(),
  onToggleSave = null,
  showControls = true,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const tileLayerRef = useRef(null);
  const markersLayerRef = useRef(null);
  const routeLayerRef = useRef(null);
  const userLayerRef = useRef(null);

  const [tileMode, setTileMode] = useState('osm');
  const [routeMeta, setRouteMeta] = useState(null);

  // Keep latest callbacks in refs so Leaflet event listeners never go stale
  const callbacksRef = useRef({ onSelectPlace, onAddToItinerary, onToggleSave, onPickCoords });
  callbacksRef.current = { onSelectPlace, onAddToItinerary, onToggleSave, onPickCoords };

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: MUMBAI_CENTER,
      zoom: 10,
      zoomControl: true,
      scrollWheelZoom: true,
    });

    const layerCfg = TILE_LAYERS[tileMode];
    tileLayerRef.current = L.tileLayer(layerCfg.url, {
      attribution: layerCfg.attribution,
      maxZoom: 19,
    }).addTo(map);

    routeLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);
    userLayerRef.current = L.layerGroup().addTo(map);

    map.on('click', (e) => {
      if (callbacksRef.current.onPickCoords) {
        callbacksRef.current.onPickCoords({
          lat: Number(e.latlng.lat.toFixed(6)),
          lng: Number(e.latlng.lng.toFixed(6)),
        });
      }
    });

    // Delegate popup button clicks
    map.on('popupopen', (e) => {
      const popupEl = e.popup.getElement();
      if (!popupEl) return;
      popupEl.onclick = (ev) => {
        const btn = ev.target.closest('[data-action]');
        if (!btn) return;
        const action = btn.getAttribute('data-action');
        const pid = btn.getAttribute('data-id');
        const target =
          places.find((p) => p.id === pid) ||
          itineraryStops.find((s) => s.place?.id === pid)?.place;
        if (!target) return;
        if (action === 'details') callbacksRef.current.onSelectPlace?.(target);
        if (action === 'itinerary') callbacksRef.current.onAddToItinerary?.(target);
        if (action === 'save') callbacksRef.current.onToggleSave?.(target);
      };
    });

    mapRef.current = map;

    const ro = new ResizeObserver(() => {
      map.invalidateSize();
    });
    ro.observe(containerRef.current);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Switch tile provider cleanly
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    const cfg = TILE_LAYERS[tileMode];
    tileLayerRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: 19,
    }).addTo(map);
  }, [tileMode]);

  // Render place markers + picked pin
  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    const boundsPoints = [];
    const itineraryOrderMap = new Map();
    itineraryStops.forEach((s, idx) => {
      if (s.place?.id) itineraryOrderMap.set(s.place.id, idx + 1);
    });

    if (pickMode && pickedCoords?.lat != null && pickedCoords?.lng != null) {
      const pickIcon = L.divIcon({
        className: 'vybe-pin-wrap',
        html: `<div class="vybe-pin pick-pin"><span>★</span></div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      });
      L.marker([pickedCoords.lat, pickedCoords.lng], { icon: pickIcon })
        .addTo(layer)
        .bindPopup('<b>Selected location</b><br/>Click anywhere on the map to move pin.')
        .openPopup();
      boundsPoints.push([pickedCoords.lat, pickedCoords.lng]);
    }

    places.forEach((place) => {
      const pos = getCoords(place);
      if (!pos) return;
      boundsPoints.push(pos);

      const stopNum = itineraryOrderMap.get(place.id);
      const isSelected = selectedPlaceId === place.id;
      const color = CATEGORY_COLORS[place.category] || '#14213d';
      const gemRing = place.is_hidden_gem ? ' gem-ring' : '';
      const activeCls = isSelected ? ' active-pin' : '';
      const label = stopNum ? String(stopNum) : place.is_hidden_gem ? '✦' : '•';

      const icon = L.divIcon({
        className: 'vybe-pin-wrap',
        html: `<div class="vybe-pin${stopNum ? ' stop-pin' : ''}${gemRing}${activeCls}" style="background:${
          stopNum ? '#f4775b' : color
        }"><span>${label}</span></div>`,
        iconSize: [stopNum ? 30 : 24, stopNum ? 30 : 24],
        iconAnchor: [stopNum ? 15 : 12, stopNum ? 15 : 12],
      });

      const isSaved = savedIds.has(place.id) || savedIds.has(place.name);
      const distLine =
        place.distance_km != null ? `<span class="pop-dist">${place.distance_km} km away</span>` : '';
      const popupHtml = `
        <div class="vybe-popup">
          <div class="pop-top">
            <span class="pop-area">${escapeHtml(place.area)}${
        place.locality ? ` · ${escapeHtml(place.locality)}` : ''
      }</span>
            ${distLine}
          </div>
          <h4>${escapeHtml(place.name)}</h4>
          <div class="pop-cat">${escapeHtml(place.category)}</div>
          <p>${escapeHtml(place.description || '')}</p>
          <div class="pop-actions">
            ${
              callbacksRef.current.onSelectPlace
                ? `<button type="button" class="pop-btn primary" data-action="details" data-id="${escapeHtml(
                    place.id
                  )}">Details</button>`
                : ''
            }
            ${
              callbacksRef.current.onAddToItinerary
                ? `<button type="button" class="pop-btn" data-action="itinerary" data-id="${escapeHtml(
                    place.id
                  )}">${stopNum ? `Stop #${stopNum}` : '+ Itinerary'}</button>`
                : ''
            }
            ${
              callbacksRef.current.onToggleSave
                ? `<button type="button" class="pop-btn" data-action="save" data-id="${escapeHtml(
                    place.id
                  )}">${isSaved ? '♥ Saved' : '♡ Save'}</button>`
                : ''
            }
          </div>
        </div>
      `;

      const marker = L.marker(pos, { icon }).addTo(layer).bindPopup(popupHtml, { maxWidth: 270 });
      if (isSelected) {
        marker.openPopup();
      }
    });

    if (userLocation?.lat != null && userLocation?.lng != null) {
      boundsPoints.push([userLocation.lat, userLocation.lng]);
    }

    if (!pickMode && boundsPoints.length > 0) {
      if (boundsPoints.length === 1) {
        map.setView(boundsPoints[0], 13, { animate: true });
      } else {
        map.fitBounds(L.latLngBounds(boundsPoints), { padding: [36, 36], maxZoom: 14 });
      }
    }
  }, [places, itineraryStops, selectedPlaceId, pickMode, pickedCoords, userLocation, savedIds]);

  // Render user geolocation pin
  useEffect(() => {
    const layer = userLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (userLocation?.lat != null && userLocation?.lng != null) {
      const userIcon = L.divIcon({
        className: 'vybe-pin-wrap',
        html: `<div class="vybe-user-dot"><span></span></div>`,
        iconSize: [20, 20],
        iconAnchor: [10, 10],
      });
      L.marker([userLocation.lat, userLocation.lng], { icon: userIcon })
        .addTo(layer)
        .bindPopup('<b>Your live location</b>');
    }
  }, [userLocation]);

  // Render open-source OSRM route (with fallback dashed line) for itinerary stops
  useEffect(() => {
    const layer = routeLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    setRouteMeta(null);

    const stopCoords = itineraryStops
      .map((s) => getCoords(s.place))
      .filter(Boolean);

    if (stopCoords.length < 2) return;

    let cancelled = false;
    const drawFallback = () => {
      L.polyline(stopCoords, {
        color: '#f4775b',
        weight: 3,
        dashArray: '7, 7',
        opacity: 0.9,
      }).addTo(layer);
    };

    const coordQuery = stopCoords.map(([lat, lng]) => `${lng},${lat}`).join(';');
    fetch(`https://router.project-osrm.org/route/v1/driving/${coordQuery}?overview=full&geometries=geojson`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('OSRM unavailable'))))
      .then((data) => {
        if (cancelled) return;
        const route = data?.routes?.[0];
        if (route?.geometry?.coordinates?.length) {
          const latlngs = route.geometry.coordinates.map(([lng, lat]) => [lat, lng]);
          L.polyline(latlngs, {
            color: '#f4775b',
            weight: 4,
            opacity: 0.92,
          }).addTo(layer);
          setRouteMeta({
            km: (route.distance / 1000).toFixed(1),
            mins: Math.max(1, Math.round(route.duration / 60)),
            provider: 'OSRM (OpenStreetMap)',
          });
        } else {
          drawFallback();
        }
      })
      .catch(() => {
        if (!cancelled) drawFallback();
      });

    return () => {
      cancelled = true;
    };
  }, [itineraryStops]);

  const handleFitAll = () => {
    const map = mapRef.current;
    if (!map) return;
    const pts = places.map(getCoords).filter(Boolean);
    if (userLocation?.lat != null) pts.push([userLocation.lat, userLocation.lng]);
    if (pts.length > 1) {
      map.fitBounds(L.latLngBounds(pts), { padding: [36, 36], maxZoom: 14 });
    } else if (pts.length === 1) {
      map.setView(pts[0], 13);
    } else {
      map.setView(MUMBAI_CENTER, 10);
    }
  };

  const plottedCount = places.filter(getCoords).length;

  return (
    <div className="livemap-shell" style={{ height }}>
      <div ref={containerRef} className="livemap-canvas" />

      {showControls && (
        <div className="livemap-toolbar">
          <span className="map-badge">
            {pickMode ? 'Click map to drop pin' : `${plottedCount} pins live · OpenStreetMap`}
          </span>

          <div className="map-btn-group">
            {onLocateMe && (
              <button type="button" className="map-ctrl-btn" onClick={onLocateMe}>
                <LocateFixed size={13} /> {userLocation ? 'Near me active' : 'Near me'}
              </button>
            )}
            <button
              type="button"
              className="map-ctrl-btn"
              onClick={() => setTileMode((m) => (m === 'osm' ? 'topo' : 'osm'))}
            >
              <Layers size={13} /> {TILE_LAYERS[tileMode].label}
            </button>
            {!pickMode && (
              <button type="button" className="map-ctrl-btn" onClick={handleFitAll}>
                <Maximize2 size={13} /> Fit all
              </button>
            )}
          </div>
        </div>
      )}

      {routeMeta && (
        <div className="livemap-route-chip">
          <Navigation size={13} />
          <span>
            Route: {routeMeta.km} km (~{routeMeta.mins} min drive) · {routeMeta.provider}
          </span>
        </div>
      )}
    </div>
  );
}
