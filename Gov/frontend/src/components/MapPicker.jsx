import React, { useEffect, useRef, useState } from 'react';
import ReactDOM from 'react-dom';
import { useTranslation } from 'react-i18next';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, ChevronRight, Search } from 'lucide-react';
import api from '../config/api';
import { buildMarkerOptions } from '../utils/mapMarker';
import { addBaseLayers, DEFAULT_CENTER } from '../utils/mapLayers';

/**
 * Map with one movable pin, shown inside the element `mapContainerId`, and a list of search results.
 * Set `search` to a new `{ text }` object to look an address up.
 * `onLocationSelect(lat, lng, address)` gets null while the address is loading and '' when it is unknown.
 */
const MapPicker = ({ onLocationSelect, location = null, search = null, mapContainerId = 'map-only-container' }) => {
  const { t } = useTranslation();
  const mapRef = useRef(null);
  const mapInstance = useRef(null);
  const markerRef = useRef(null);
  const lastSet = useRef(null);
  const requestId = useRef(0);
  const onSelectRef = useRef(onLocationSelect);
  onSelectRef.current = onLocationSelect;

  const [container, setContainer] = useState(null);
  const [results, setResults] = useState(null); // null = closed
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    setContainer(document.getElementById(mapContainerId));
  }, [mapContainerId]);

  const movePin = (lat, lng, zoom) => {
    lastSet.current = { lat, lng };
    markerRef.current?.setLatLng([lat, lng]);
    if (zoom) mapInstance.current?.setView([lat, lng], zoom);
  };

  const choosePoint = async (lat, lng) => {
    movePin(lat, lng);
    const id = (requestId.current += 1);
    onSelectRef.current(lat, lng, null);
    let address = '';
    try {
      address = (await api.get('/api/geocode/reverse', { params: { lat, lng }, timeout: 8000 })).data.address || '';
    } catch (_error) {
      // The pin is enough; the resident can type the address
    }
    if (id === requestId.current) onSelectRef.current(lat, lng, address);
  };

  useEffect(() => {
    if (!mapRef.current) return undefined;
    const start = location ? [location.latitude, location.longitude] : DEFAULT_CENTER;
    const map = L.map(mapRef.current).setView(start, location ? 15 : 12);
    addBaseLayers(map);
    mapInstance.current = map;
    markerRef.current = L.marker(start, { draggable: true, alt: t('mark_location'), ...buildMarkerOptions(L) }).addTo(map);
    if (location) lastSet.current = { lat: location.latitude, lng: location.longitude };
    markerRef.current.on('dragend', (event) => {
      const { lat, lng } = event.target.getLatLng();
      choosePoint(lat, lng);
    });
    map.on('click', (event) => choosePoint(event.latlng.lat, event.latlng.lng));
    return () => {
      map.remove();
      mapInstance.current = null;
    };
    // The map is created once; later changes arrive through `location`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [container]);

  useEffect(() => {
    if (!location || (lastSet.current?.lat === location.latitude && lastSet.current?.lng === location.longitude)) return;
    movePin(location.latitude, location.longitude, 16);
  }, [location]);

  useEffect(() => {
    if (!search) {
      setResults(null);
      return undefined;
    }
    let active = true;
    setSearching(true);
    setResults([]);
    api
      .get('/api/geocode/search', { params: { q: search.text }, timeout: 8000 })
      .then(({ data }) => active && setResults(data))
      .catch(() => active && setResults([]))
      .finally(() => active && setSearching(false));
    return () => {
      active = false;
    };
  }, [search]);

  const selectResult = (place) => {
    requestId.current += 1; // Ignore an address lookup that is still running
    movePin(place.latitude, place.longitude, 17);
    setResults(null);
    onLocationSelect(place.latitude, place.longitude, place.label);
  };

  return (
    <>
      {results && (
        <div className="cs-map-results" aria-live="polite">
          {searching ? (
            <p>
              <span className="cs-spinner" /> {t('map_searching')}
            </p>
          ) : results.length === 0 ? (
            <p>
              <Search size={18} strokeWidth={1.5} aria-hidden="true" /> {t('map_no_results')} &ldquo;{search?.text}&rdquo;.{' '}
              {t('map_try_specific')}
            </p>
          ) : (
            <ul>
              {results.map((place) => {
                const [name, ...rest] = place.label.split(',');
                return (
                  <li key={`${place.latitude},${place.longitude}`}>
                    <button type="button" onClick={() => selectResult(place)}>
                      <MapPin size={16} strokeWidth={1.5} aria-hidden="true" />
                      <span>
                        <strong>{name}</strong>
                        <small>{rest.join(',').trim()}</small>
                      </span>
                      <ChevronRight size={16} strokeWidth={1.5} aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
      {container && ReactDOM.createPortal(<div ref={mapRef} style={{ width: '100%', height: '100%' }} />, container)}
    </>
  );
};

export default MapPicker;
