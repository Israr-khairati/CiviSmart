import React, { useEffect, useRef } from 'react';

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

      const googleStreets = window.L.tileLayer('http://{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
        maxZoom: 20,
        subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
        attribution: 'Map data &copy; Google',
      });

      const googleHybrid = window.L.tileLayer('http://{s}.google.com/vt/lyrs=s,h&x={x}&y={y}&z={z}', {
        maxZoom: 20,
        subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
        attribution: 'Map data &copy; Google',
      });

      const googleSat = window.L.tileLayer('http://{s}.google.com/vt/lyrs=s&x={x}&y={y}&z={z}', {
        maxZoom: 20,
        subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
        attribution: 'Map data &copy; Google',
      });

      const osm = window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
      });

      googleStreets.addTo(mapInstance.current);

      window.L.control
        .layers({
          'Google Streets': googleStreets,
          'Google Hybrid': googleHybrid,
          'Google Satellite': googleSat,
          OpenStreetMap: osm,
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
      (c) => c.location && c.location.latitude && c.location.longitude
    );

    if (validComplaints.length > 0) {
      const markers = [];
      validComplaints.forEach((c) => {
        const priorityColor =
          c.priority === 'High' ? '#b42318' : c.priority === 'Medium' ? '#9a5b13' : '#4e5259';
        const statusBg =
          c.status === 'Resolved' ? '#eef7f2' : c.status === 'In Progress' ? '#edf2f8' : '#fbf5eb';
        const statusText =
          c.status === 'Resolved' ? '#157347' : c.status === 'In Progress' ? '#1b4d89' : '#9a5b13';

        const marker = L.marker([c.location.latitude, c.location.longitude])
          .bindPopup(`
            <div style="min-width: 200px; font-family: 'IBM Plex Sans', sans-serif; color: #16171a;">
              <div style="font-weight: 500; font-size: 14px;">${c.category}</div>
              ${
                c.description
                  ? `<p style="margin: 6px 0 0; color: #4e5259; font-size: 12px; line-height: 1.4;">${c.description.substring(0, 100)}${
                      c.description.length > 100 ? '...' : ''
                    }</p>`
                  : ''
              }
              <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 8px; gap: 8px;">
                <span style="font-size: 12px; font-weight: 500; color: ${priorityColor};">${c.priority || 'Medium'} priority</span>
                <span style="padding: 2px 8px; border-radius: 4px; font-size: 12px; font-weight: 500; background-color: ${statusBg}; color: ${statusText};">${c.status}</span>
              </div>
            </div>
          `)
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
