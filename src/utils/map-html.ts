export interface MapStorePoint {
  id: string;
  nama: string;
  alamat: string;
  lat: number;
  lng: number;
  jamBuka: string;
  distanceLabel?: string;
  isOpen?: boolean;
  hasBarcode?: boolean;
}

export interface MapHtmlProps {
  userLocation: { latitude: number; longitude: number; accuracy?: number | null } | null;
  stores?: MapStorePoint[];
  selectedStoreId?: string | null;
  isDarkMode?: boolean;
  zoom?: number;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function generateMapHtml({
  userLocation,
  stores = [],
  selectedStoreId = null,
  isDarkMode = false,
  zoom = 13,
}: MapHtmlProps): string {
  const defaultMalangLat = -7.9666;
  const defaultMalangLng = 112.6326;
  const centerLat = userLocation ? userLocation.latitude : defaultMalangLat;
  const centerLng = userLocation ? userLocation.longitude : defaultMalangLng;
  const hasUser = Boolean(userLocation);

  const userLat = userLocation?.latitude ?? defaultMalangLat;
  const userLng = userLocation?.longitude ?? defaultMalangLng;
  const userAccuracy = userLocation?.accuracy ?? 15;

  const safeStoresJson = JSON.stringify(
    stores.map(store => ({
      id: store.id,
      nama: escapeHtml(store.nama),
      alamat: escapeHtml(store.alamat),
      lat: store.lat,
      lng: store.lng,
      jamBuka: escapeHtml(store.jamBuka),
      distanceLabel: store.distanceLabel ? escapeHtml(store.distanceLabel) : '',
      isOpen: store.isOpen !== false,
    }))
  );

  const mapBg = isDarkMode ? '#0f172a' : '#eef2f6';
  const popupBg = isDarkMode ? '#1e293b' : '#ffffff';
  const popupTitleColor = isDarkMode ? '#f8fafc' : '#0b1c30';
  const popupSubColor = isDarkMode ? '#cbd5e1' : '#64748b';

  return `
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>Peta Toko Terdekat Malang</title>
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body, #map {
      width: 100%;
      height: 100%;
      background: ${mapBg};
      overflow: hidden;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }

    .user-pulse-marker {
      position: relative;
      width: 24px;
      height: 24px;
    }
    .user-pulse-dot {
      width: 14px;
      height: 14px;
      background: #0284c7;
      border: 3px solid #ffffff;
      border-radius: 50%;
      position: absolute;
      top: 5px;
      left: 5px;
      box-shadow: 0 2px 6px rgba(0,0,0,0.35);
      z-index: 2;
    }
    .user-pulse-ring {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      background: rgba(2, 132, 199, 0.35);
      position: absolute;
      top: -2px;
      left: -2px;
      animation: pulse 2s infinite ease-out;
      z-index: 1;
    }
    @keyframes pulse {
      0% { transform: scale(0.6); opacity: 1; }
      100% { transform: scale(2.2); opacity: 0; }
    }

    .store-pin {
      width: 30px;
      height: 30px;
      border-radius: 50% 50% 50% 0;
      transform: rotate(-45deg);
      background: #16a34a;
      border: 2px solid #ffffff;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 3px 8px rgba(0,0,0,0.3);
      transition: transform 0.18s ease, background 0.18s ease;
    }
    .store-pin.closed {
      background: #64748b;
    }
    .store-pin.selected {
      background: #064e3b;
      border: 2.5px solid #facc15;
      transform: rotate(-45deg) scale(1.22);
      box-shadow: 0 4px 12px rgba(22, 163, 74, 0.55);
    }
    .store-pin-inner {
      transform: rotate(45deg);
      font-size: 13px;
      line-height: 1;
    }

    .leaflet-popup-content-wrapper {
      border-radius: 12px;
      background: ${popupBg};
      box-shadow: 0 4px 14px rgba(0,0,0,0.2);
      padding: 2px 6px;
    }
    .leaflet-popup-tip {
      background: ${popupBg};
    }
    .popup-title {
      font-size: 13px;
      font-weight: 700;
      color: ${popupTitleColor};
      margin-bottom: 2px;
    }
    .popup-sub {
      font-size: 11px;
      color: ${popupSubColor};
    }
    .popup-meta {
      margin-top: 4px;
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    .popup-pill {
      display: inline-block;
      padding: 2px 7px;
      border-radius: 6px;
      font-size: 10px;
      font-weight: 700;
    }
    .popup-pill.open { background: #dcfce7; color: #166534; }
    .popup-pill.closed { background: #fee2e2; color: #991b1b; }
    .popup-pill.dist { background: #e0f2fe; color: #0369a1; }
  </style>
</head>
<body>
  <div id="map"></div>

  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    (function() {
      var stores = ${safeStoresJson};
      var initialSelectedId = ${JSON.stringify(selectedStoreId)};
      var hasUser = ${hasUser};
      var userLat = ${userLat};
      var userLng = ${userLng};

      var map = L.map('map', {
        zoomControl: false,
        attributionControl: false
      }).setView([${centerLat}, ${centerLng}], ${zoom});

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19
      }).addTo(map);

      function notifyParent(payload) {
        var encoded = JSON.stringify(payload);
        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
          window.ReactNativeWebView.postMessage(encoded);
        } else if (window.parent && window.parent !== window) {
          window.parent.postMessage(encoded, '*');
        }
      }

      var userMarker = null;
      if (hasUser) {
        var userIcon = L.divIcon({
          className: 'custom-user-icon',
          html: '<div class="user-pulse-marker"><div class="user-pulse-ring"></div><div class="user-pulse-dot"></div></div>',
          iconSize: [24, 24],
          iconAnchor: [12, 12],
          popupAnchor: [0, -12]
        });

        userMarker = L.marker([userLat, userLng], { icon: userIcon, zIndexOffset: 500 }).addTo(map);
        userMarker.bindPopup(
          '<div class="popup-title">Lokasi Saya</div>' +
          '<div class="popup-sub">Lat: ' + userLat.toFixed(5) + ', Lng: ' + userLng.toFixed(5) + '</div>'
        );

        L.circle([userLat, userLng], {
          radius: Math.min(Math.max(${userAccuracy}, 15), 120),
          color: '#38bdf8',
          fillColor: '#38bdf8',
          fillOpacity: 0.16,
          weight: 1
        }).addTo(map);
      }

      var storeMarkers = {};
      function buildStoreIcon(store, isSelected) {
        var cls = 'store-pin';
        if (!store.isOpen) cls += ' closed';
        if (isSelected) cls += ' selected';
        return L.divIcon({
          className: 'custom-store-icon',
          html: '<div class="' + cls + '"><div class="store-pin-inner">🛒</div></div>',
          iconSize: [30, 30],
          iconAnchor: [15, 30],
          popupAnchor: [0, -30]
        });
      }

      stores.forEach(function(store) {
        var marker = L.marker([store.lat, store.lng], {
          icon: buildStoreIcon(store, store.id === initialSelectedId),
          zIndexOffset: store.id === initialSelectedId ? 450 : 100
        }).addTo(map);

        var statusPill = store.isOpen
          ? '<span class="popup-pill open">Buka</span>'
          : '<span class="popup-pill closed">Tutup</span>';
        var distPill = store.distanceLabel
          ? '<span class="popup-pill dist">' + store.distanceLabel + '</span>'
          : '';

        marker.bindPopup(
          '<div class="popup-title">' + store.nama + '</div>' +
          '<div class="popup-sub">' + store.alamat + '</div>' +
          '<div class="popup-meta">' + statusPill + distPill + '</div>'
        );

        marker.on('click', function() {
          highlightStoreMarker(store.id);
          notifyParent({ type: 'selectStore', storeId: store.id });
        });

        storeMarkers[store.id] = { marker: marker, store: store };
      });

      function highlightStoreMarker(storeId) {
        Object.keys(storeMarkers).forEach(function(id) {
          var entry = storeMarkers[id];
          var isSelected = id === storeId;
          entry.marker.setIcon(buildStoreIcon(entry.store, isSelected));
          entry.marker.setZIndexOffset(isSelected ? 450 : 100);
        });
      }

      function fitUserAndNearest() {
        var points = [];
        if (hasUser) {
          points.push([userLat, userLng]);
        }
        var maxNearest = stores.slice(0, 3);
        maxNearest.forEach(function(s) {
          points.push([s.lat, s.lng]);
        });
        if (points.length >= 2) {
          var bounds = L.latLngBounds(points);
          map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15, animate: true });
        } else if (hasUser) {
          map.setView([userLat, userLng], 15);
        } else if (stores.length > 0) {
          map.setView([stores[0].lat, stores[0].lng], 13);
        }
      }

      fitUserAndNearest();

      window.handleMapCommand = function(payload) {
        try {
          if (!payload || !payload.action) return;
          if (payload.action === 'centerUser' && hasUser) {
            map.flyTo([userLat, userLng], 15, { animate: true, duration: 0.7 });
            if (userMarker) userMarker.openPopup();
          } else if (payload.action === 'fitNearest') {
            fitUserAndNearest();
          } else if (payload.action === 'focusStore' && payload.storeId) {
            highlightStoreMarker(payload.storeId);
            var entry = storeMarkers[payload.storeId];
            if (entry) {
              map.flyTo([entry.store.lat, entry.store.lng], 15, { animate: true, duration: 0.7 });
              entry.marker.openPopup();
            }
          } else if (payload.action === 'clearHighlight') {
            highlightStoreMarker(null);
            map.closePopup();
          } else if (payload.action === 'zoomIn') {
            map.zoomIn();
          } else if (payload.action === 'zoomOut') {
            map.zoomOut();
          }
        } catch (e) {}
      };

      function onMessageEvent(event) {
        try {
          var payload = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
          window.handleMapCommand(payload);
        } catch (e) {}
      }

      window.addEventListener('message', onMessageEvent);
      document.addEventListener('message', onMessageEvent);
    })();
  </script>
</body>
</html>
  `;
}
