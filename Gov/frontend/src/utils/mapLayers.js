import L from 'leaflet';

/** Hubballi-Dharwad */
export const DEFAULT_CENTER = [15.3647, 75.124];

/** Add the street map and the layer switch. */
export function addBaseLayers(map) {
  const osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors',
  });
  const streets = L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
    maxZoom: 20,
    attribution: '&copy; OpenStreetMap &copy; CARTO',
  });
  osm.addTo(map);
  L.control.layers({ OpenStreetMap: osm, 'Street Voyager': streets }).addTo(map);
}
