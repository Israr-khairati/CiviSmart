const PIN_COLOUR = { Resolved: '#2fbf86', 'In Progress': '#ffb21a' };

/** Pin coloured by status. The markup is fixed; no report text ever reaches it. */
export function buildMarkerOptions(L, status) {
  if (typeof L.divIcon !== 'function') return {};
  const colour = PIN_COLOUR[status] || '#ef5f4c';
  return {
    icon: L.divIcon({
      className: 'cs-marker',
      html: `<svg width="34" height="42" viewBox="0 0 34 42"><path d="M17 41C8 29 2 24 2 16a15 15 0 0 1 30 0c0 8-6 13-15 25z" fill="${colour}" stroke="#fff" stroke-width="2.5"/><circle cx="17" cy="16" r="5.5" fill="#052a30"/></svg>`,
      iconSize: [34, 42],
      iconAnchor: [17, 41],
      popupAnchor: [0, -36],
    }),
  };
}
