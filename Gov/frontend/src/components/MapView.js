import React, { useEffect, useRef } from 'react';
import { buildMarkerOptions } from '../utils/mapMarker';

const PRIORITY_COLOUR = { High: 'var(--danger)', Medium: 'var(--warning)' };
const STATUS_TONE = { Resolved: 'positive', 'In Progress': 'info' };

function buildPopupElement(c) {
  const root = document.createElement('div');
  root.style.minWidth = '210px';

  const catEl = document.createElement('div');
  catEl.style.cssText = 'font: 600 18px/1.2 var(--font-display)';
  catEl.textContent = c.category || 'Issue';
  root.appendChild(catEl);

  if (c.description) {
    const descEl = document.createElement('p');
    descEl.style.cssText = 'margin: 6px 0 0; color: var(--text-secondary); font-size: 13px; line-height: 1.45';
    const text = String(c.description);
    descEl.textContent = text.length > 100 ? `${text.substring(0, 100)}...` : text;
    root.appendChild(descEl);
  }

  const metaRow = document.createElement('div');
  metaRow.style.cssText =
    'display: flex; justify-content: space-between; align-items: center; margin-top: 10px; gap: 10px; font-size: 13px; font-weight: 600';

  const priorityEl = document.createElement('span');
  priorityEl.style.color = PRIORITY_COLOUR[c.priority || 'Medium'] || 'var(--text-secondary)';
  priorityEl.textContent = `${c.priority || 'Medium'} priority`;

  const tone = STATUS_TONE[c.status] || 'warning';
  const statusEl = document.createElement('span');
  statusEl.style.cssText = `padding: 3px 10px; border-radius: 99px; background: var(--${tone}-bg); color: var(--${tone})`;
  statusEl.textContent = c.status || 'Pending';

  metaRow.appendChild(priorityEl);
  metaRow.appendChild(statusEl);
  root.appendChild(metaRow);

  return root;
}

const MapView = ({ complaints, selectedComplaint = null, height = '360px' }) => {
  const mapRef = useRef(null);
  const mapInstance = useRef(null);
  const markersRef = useRef({});
  const hasInitialFit = useRef(false);

  useEffect(() => {
    if (!window.L || !mapRef.current) return;

    if (!mapInstance.current) {
      mapInstance.current = window.L.map(mapRef.current).setView([15.3647, 75.124], 12);

      mapInstance.current.on('movestart', () => {
        hasInitialFit.current = true;
      });

      const osm = window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors',
      });

      const cartoStreets = window.L.tileLayer(
        'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
        {
          maxZoom: 20,
          attribution: '&copy; OpenStreetMap &copy; CARTO',
        }
      );

      osm.addTo(mapInstance.current);

      window.L.control
        .layers({
          OpenStreetMap: osm,
          'Street Voyager': cartoStreets,
        })
        .addTo(mapInstance.current);
    }

    const L = window.L;
    const map = mapInstance.current;

    map.eachLayer((layer) => {
      if (layer instanceof L.Marker) {
        map.removeLayer(layer);
      }
    });
    markersRef.current = {};

    const validComplaints = (complaints || []).filter(
      (c) => c.location && Number.isFinite(c.location.latitude) && Number.isFinite(c.location.longitude)
    );

    if (validComplaints.length > 0) {
      const markers = [];
      validComplaints.forEach((c) => {
        // Construct popup strictly using textContent nodes to prevent stored XSS
        const popupNode = buildPopupElement(c);
        const marker = L.marker([c.location.latitude, c.location.longitude], buildMarkerOptions(L, c.status))
          .bindPopup(popupNode)
          .addTo(map);
        markers.push(marker);
        markersRef.current[c._id] = marker;
      });

      if (!selectedComplaint && !hasInitialFit.current) {
        const group = new L.featureGroup(markers);
        map.fitBounds(group.getBounds().pad(0.1));
        hasInitialFit.current = true;
      }
    }
  }, [complaints, selectedComplaint]);

  useEffect(() => {
    if (selectedComplaint && mapInstance.current && markersRef.current[selectedComplaint._id]) {
      const marker = markersRef.current[selectedComplaint._id];
      mapInstance.current.setView(marker.getLatLng(), 16, { animate: true });
      marker.openPopup();
      hasInitialFit.current = true;
    }
  }, [selectedComplaint]);

  return (
    <div
      ref={mapRef}
      style={{
        height,
        width: '100%',
        borderRadius: 'var(--radius-lg)',
        border: '1px solid var(--border)',
        overflow: 'hidden',
        zIndex: 1,
      }}
    />
  );
};

export default MapView;
