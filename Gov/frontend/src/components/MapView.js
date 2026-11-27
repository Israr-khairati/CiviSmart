import React, { useEffect, useRef } from 'react';

function buildPopupElement(c) {
  const root = document.createElement('div');
  root.style.minWidth = '200px';
  root.style.fontFamily = "'IBM Plex Sans', sans-serif";
  root.style.color = '#16171a';

  const catEl = document.createElement('div');
  catEl.style.fontWeight = '500';
  catEl.style.fontSize = '14px';
  catEl.textContent = c.category || 'Issue';
  root.appendChild(catEl);

  if (c.description) {
    const descEl = document.createElement('p');
    descEl.style.margin = '6px 0 0';
    descEl.style.color = '#4e5259';
    descEl.style.fontSize = '12px';
    descEl.style.lineHeight = '1.4';
    const text = String(c.description);
    descEl.textContent = text.length > 100 ? `${text.substring(0, 100)}...` : text;
    root.appendChild(descEl);
  }

  const metaRow = document.createElement('div');
  metaRow.style.display = 'flex';
  metaRow.style.justifyContent = 'space-between';
  metaRow.style.alignItems = 'center';
  metaRow.style.marginTop = '8px';
  metaRow.style.gap = '8px';

  const priorityEl = document.createElement('span');
  priorityEl.style.fontSize = '12px';
  priorityEl.style.fontWeight = '500';
  priorityEl.style.color =
    c.priority === 'High' ? '#b42318' : c.priority === 'Medium' ? '#9a5b13' : '#4e5259';
  priorityEl.textContent = `${c.priority || 'Medium'} priority`;

  const statusEl = document.createElement('span');
  statusEl.style.padding = '2px 8px';
  statusEl.style.borderRadius = '4px';
  statusEl.style.fontSize = '12px';
  statusEl.style.fontWeight = '500';
  statusEl.style.backgroundColor =
    c.status === 'Resolved' ? '#eef7f2' : c.status === 'In Progress' ? '#edf2f8' : '#fbf5eb';
  statusEl.style.color =
    c.status === 'Resolved' ? '#157347' : c.status === 'In Progress' ? '#1b4d89' : '#9a5b13';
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
        const marker = L.marker([c.location.latitude, c.location.longitude])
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
