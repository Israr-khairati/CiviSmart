import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import ReactDOM from 'react-dom';
import { Building2, MapPin, ChevronRight, Search } from 'lucide-react';

const MapPicker = ({ onLocationSelect, initialLocation = null, externalSearchQuery = '' }) => {
  const { t } = useTranslation();
  const mapRef = useRef(null);
  const mapInstance = useRef(null);
  const markerRef = useRef(null);
  const [isSearching, setIsSearching] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const lastSearchedQuery = useRef('');
  const searchTimeout = useRef(null);
  const activeFetchId = useRef(0);
  const geocodeCache = useRef(new Map());
  const [mapContainer, setMapContainer] = useState(null);
  const lastSetLocation = useRef({ lat: null, lng: null });

  useEffect(() => {
    const container = document.getElementById('map-only-container');
    if (container) {
      setMapContainer(container);
    } else {
      const timer = setTimeout(() => {
        const retryContainer = document.getElementById('map-only-container');
        if (retryContainer) setMapContainer(retryContainer);
      }, 100);
      return () => clearTimeout(timer);
    }
  }, []);

  const fetchNominatimAddress = async (lat, lng, signal) => {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
      {
        headers: {
          'User-Agent': 'CiviSmart-Gov/1.0',
        },
        signal: signal || AbortSignal.timeout(3000),
      }
    );
    if (!response.ok) throw new Error('Nominatim request failed');
    const data = await response.json();

    if (data.address) {
      const addr = data.address;
      const parts = [];

      if (addr.house_number) parts.push(addr.house_number);
      if (addr.road) parts.push(addr.road);
      if (addr.suburb || addr.neighbourhood) parts.push(addr.suburb || addr.neighbourhood);
      if (addr.city_district) parts.push(addr.city_district);
      if (addr.city || addr.town || addr.village) parts.push(addr.city || addr.town || addr.village);
      if (addr.postcode) parts.push(addr.postcode);

      if (parts.length > 0) {
        return parts.join(', ');
      }
    }

    return data.display_name || '';
  };

  const fetchAddress = async (lat, lng) => {
    const cacheKey = `${lat.toFixed(5)},${lng.toFixed(5)}`;
    if (geocodeCache.current.has(cacheKey)) {
      return geocodeCache.current.get(cacheKey);
    }

    const fetchId = ++activeFetchId.current;
    const controller = new AbortController();
    const { signal } = controller;

    try {
      const fetchers = [fetchNominatimAddress(lat, lng, signal)];

      if (window.google && window.google.maps) {
        fetchers.push(
          (async () => {
            const geocoder = new window.google.maps.Geocoder();
            const latlng = { lat: parseFloat(lat), lng: parseFloat(lng) };

            return new Promise((resolve, reject) => {
              const timeoutId = setTimeout(() => reject(new Error('Google timeout')), 2000);

              geocoder.geocode({ location: latlng }, (results, status) => {
                clearTimeout(timeoutId);
                if (status === 'OK' && results[0]) {
                  resolve(results[0].formatted_address);
                } else {
                  reject(new Error('Google geocoding failed'));
                }
              });
            });
          })()
        );
      }

      const address = await Promise.any(fetchers);
      controller.abort();

      if (address && fetchId === activeFetchId.current) {
        geocodeCache.current.set(cacheKey, address);
        return address;
      }
      return fetchId === activeFetchId.current ? address : null;
    } catch (error) {
      if (error.name === 'AbortError') return fetchId === activeFetchId.current ? '' : null;
      return fetchId === activeFetchId.current ? '' : null;
    }
  };

  const fetchNominatimSearch = async (query) => {
    try {
      let biasParams = '';
      if (mapInstance.current) {
        const center = mapInstance.current.getCenter();
        const viewbox = [
          center.lng - 0.5,
          center.lat - 0.5,
          center.lng + 0.5,
          center.lat + 0.5,
        ].join(',');
        biasParams = `&viewbox=${viewbox}&bounded=0`;
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);

      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=5&addressdetails=1&countrycodes=in${biasParams}`,
        {
          headers: {
            'User-Agent': 'CiviSmart-Gov/1.0 (contact: support@civismart.gov)',
          },
          signal: controller.signal,
        }
      );

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`Nominatim error: ${response.status}`);
      }

      const data = await response.json();
      const formatted = data.map((item) => ({
        display_name: item.display_name,
        lat: item.lat,
        lon: item.lon,
        isGoogle: false,
      }));
      setSuggestions(formatted);
    } catch (error) {
      setSuggestions([]);
    } finally {
      setIsSearching(false);
    }
  };

  const handleSearch = async (query) => {
    if (!query || !query.trim() || query.length < 3) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    setIsSearching(true);
    setShowSuggestions(true);

    try {
      if (window.google && window.google.maps && window.google.maps.places) {
        const service = new window.google.maps.places.AutocompleteService();

        const googleTimeout = setTimeout(() => {
          fetchNominatimSearch(query);
        }, 3500);

        service.getPlacePredictions(
          {
            input: query,
            componentRestrictions: { country: 'in' },
          },
          (predictions, status) => {
            clearTimeout(googleTimeout);
            if (status === window.google.maps.places.PlacesServiceStatus.OK && predictions) {
              const formattedSuggestions = predictions.map((p) => ({
                display_name: p.description,
                place_id: p.place_id,
                isGoogle: true,
              }));
              setSuggestions(formattedSuggestions);
              setIsSearching(false);
            } else {
              fetchNominatimSearch(query);
            }
          }
        );
        return;
      }

      await fetchNominatimSearch(query);
    } catch (error) {
      setSuggestions([]);
      setIsSearching(false);
    }
  };

  const updateMapLocation = (newLat, newLng, address) => {
    if (mapInstance.current) {
      mapInstance.current.setView([newLat, newLng], 18);
      lastSetLocation.current = { lat: newLat, lng: newLng };

      if (markerRef.current) {
        markerRef.current.setLatLng([newLat, newLng]);
      } else if (window.L) {
        markerRef.current = window.L.marker([newLat, newLng], { draggable: true }).addTo(
          mapInstance.current
        );
        markerRef.current.on('dragend', async (event) => {
          const position = event.target.getLatLng();
          const addr = await fetchAddress(position.lat, position.lng);
          onLocationSelect(position.lat, position.lng, addr);
        });
      }

      onLocationSelect(newLat, newLng, address);
    }
    setShowSuggestions(false);
    lastSearchedQuery.current = address;
  };

  const selectSuggestion = async (suggestion) => {
    setIsSearching(true);
    setShowSuggestions(false);

    if (suggestion.isGoogle && window.google && window.google.maps) {
      const geocoder = new window.google.maps.Geocoder();
      geocoder.geocode({ placeId: suggestion.place_id }, (results, status) => {
        setIsSearching(false);
        if (status === 'OK' && results[0]) {
          const { lat, lng } = results[0].geometry.location;
          updateMapLocation(lat(), lng(), results[0].formatted_address);
        }
      });
    } else {
      const { lat, lon, display_name } = suggestion;
      setIsSearching(false);
      updateMapLocation(parseFloat(lat), parseFloat(lon), display_name);
    }
  };

  useEffect(() => {
    if (externalSearchQuery && externalSearchQuery !== lastSearchedQuery.current) {
      if (searchTimeout.current) clearTimeout(searchTimeout.current);
      searchTimeout.current = setTimeout(() => {
        handleSearch(externalSearchQuery);
      }, 500);
      return () => clearTimeout(searchTimeout.current);
    }
    if (!externalSearchQuery) {
      setSuggestions([]);
      setShowSuggestions(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalSearchQuery]);

  useEffect(() => {
    if (!window.L || !mapRef.current) return;

    const L = window.L;

    const initMap = async (lat, lng) => {
      if (!mapRef.current || mapInstance.current) return;

      mapInstance.current = L.map(mapRef.current, {
        zoomControl: true,
        scrollWheelZoom: true,
      }).setView([lat, lng], 15);
      lastSetLocation.current = { lat, lng };

      const googleStreets = L.tileLayer('http://{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
        maxZoom: 20,
        subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
        attribution: 'Map data &copy; Google',
      });

      const googleHybrid = L.tileLayer('http://{s}.google.com/vt/lyrs=s,h&x={x}&y={y}&z={z}', {
        maxZoom: 20,
        subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
        attribution: 'Map data &copy; Google',
      });

      const osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
      });

      googleStreets.addTo(mapInstance.current);

      L.control
        .layers({
          'Google Streets': googleStreets,
          'Google Hybrid': googleHybrid,
          OpenStreetMap: osm,
        })
        .addTo(mapInstance.current);

      markerRef.current = L.marker([lat, lng], { draggable: true }).addTo(mapInstance.current);

      mapInstance.current.on('click', async (e) => {
        const { lat: cLat, lng: cLng } = e.latlng;
        lastSetLocation.current = { lat: cLat, lng: cLng };
        if (markerRef.current) {
          markerRef.current.setLatLng(e.latlng);
        }

        const cacheKey = `${cLat.toFixed(5)},${cLng.toFixed(5)}`;
        if (geocodeCache.current.has(cacheKey)) {
          const cachedAddress = geocodeCache.current.get(cacheKey);
          onLocationSelect(cLat, cLng, cachedAddress);
          lastSearchedQuery.current = cachedAddress;
          return;
        }

        onLocationSelect(cLat, cLng, null);

        const address = await fetchAddress(cLat, cLng);
        if (address !== null) {
          onLocationSelect(cLat, cLng, address);
          lastSearchedQuery.current = address;
        }
      });

      markerRef.current.on('dragend', async (event) => {
        const position = event.target.getLatLng();
        const { lat: dLat, lng: dLng } = position;
        lastSetLocation.current = { lat: dLat, lng: dLng };

        const cacheKey = `${dLat.toFixed(5)},${dLng.toFixed(5)}`;
        if (geocodeCache.current.has(cacheKey)) {
          const cachedAddress = geocodeCache.current.get(cacheKey);
          onLocationSelect(dLat, dLng, cachedAddress);
          lastSearchedQuery.current = cachedAddress;
          return;
        }

        onLocationSelect(dLat, dLng, null);

        const address = await fetchAddress(dLat, dLng);
        if (address !== null) {
          onLocationSelect(dLat, dLng, address);
          lastSearchedQuery.current = address;
        }
      });

      const address = await fetchAddress(lat, lng);
      if (address !== null) {
        onLocationSelect(lat, lng, address);
        lastSearchedQuery.current = address;
      }
    };

    if (initialLocation && initialLocation.latitude) {
      initMap(initialLocation.latitude, initialLocation.longitude);
    } else {
      const tryIpFallback = async () => {
        try {
          const response = await fetch('https://ipapi.co/json/');
          const data = await response.json();
          if (data.latitude && data.longitude) {
            initMap(data.latitude, data.longitude);
          } else {
            initMap(15.3647, 75.124);
          }
        } catch (error) {
          initMap(15.3647, 75.124);
        }
      };

      const tryGeolocation = () => {
        if (
          !window.isSecureContext &&
          window.location.hostname !== 'localhost' &&
          window.location.hostname !== '127.0.0.1'
        ) {
          tryIpFallback();
          return;
        }

        if (navigator.geolocation) {
          navigator.geolocation.getCurrentPosition(
            (position) => initMap(position.coords.latitude, position.coords.longitude),
            () => tryIpFallback(),
            { timeout: 5000, enableHighAccuracy: true, maximumAge: 0 }
          );
        } else {
          tryIpFallback();
        }
      };

      tryGeolocation();
    }

    return () => {
      if (mapInstance.current) {
        mapInstance.current.remove();
        mapInstance.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapContainer]);

  useEffect(() => {
    if (mapInstance.current && initialLocation && initialLocation.latitude) {
      const { latitude, longitude } = initialLocation;

      if (latitude !== lastSetLocation.current.lat || longitude !== lastSetLocation.current.lng) {
        const newPos = [latitude, longitude];
        mapInstance.current.setView(newPos, 15);
        lastSetLocation.current = { lat: latitude, lng: longitude };

        if (markerRef.current) {
          markerRef.current.setLatLng(newPos);
        }
      }
    }
  }, [initialLocation]);

  return (
    <>
      <style>{`
        .cs-map-suggestions {
          position: absolute;
          top: calc(100% + 4px);
          left: 0;
          right: 0;
          background-color: var(--bg-surface);
          border: 1px solid var(--border-strong);
          border-radius: var(--radius-lg);
          box-shadow: var(--shadow-md);
          z-index: 2600;
          max-height: 320px;
          overflow-y: auto;
          padding: 4px;
          animation: cs-suggest-pop var(--duration-menu) var(--ease-out);
        }
        .cs-map-suggestion-row {
          width: 100%;
          padding: 8px 12px;
          border: none;
          border-radius: var(--radius-md);
          background-color: transparent;
          display: flex;
          align-items: center;
          gap: 10px;
          text-align: left;
          transition: background-color var(--duration-fast) var(--ease-out);
        }
        .cs-map-suggestion-row:hover {
          background-color: var(--bg-raised);
        }
        @keyframes cs-suggest-pop {
          from { opacity: 0; transform: translateY(-4px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>

      {showSuggestions && (suggestions.length > 0 || isSearching) && (
        <div className="cs-map-suggestions">
          {isSearching && suggestions.length === 0 ? (
            <div
              style={{
                padding: '20px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '8px',
                color: 'var(--text-muted)',
                fontSize: '13px',
              }}
            >
              <span className="cs-spinner" />
              <span>{t('map_searching')}</span>
            </div>
          ) : suggestions.length > 0 ? (
            <>
              {suggestions.map((s, i) => (
                <button
                  key={i}
                  type="button"
                  className="cs-map-suggestion-row"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    selectSuggestion(s);
                  }}
                >
                  <span
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: 'var(--radius-sm)',
                      backgroundColor: 'var(--bg-raised)',
                      border: '1px solid var(--border)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'var(--text-secondary)',
                      flexShrink: 0,
                    }}
                  >
                    {s.isGoogle ? (
                      <Building2 size={16} strokeWidth={1.5} />
                    ) : (
                      <MapPin size={16} strokeWidth={1.5} />
                    )}
                  </span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span
                      style={{
                        display: 'block',
                        fontWeight: 500,
                        color: 'var(--text-primary)',
                        fontSize: '13px',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {s.display_name.split(',')[0]}
                    </span>
                    <span
                      style={{
                        display: 'block',
                        fontSize: '12px',
                        color: 'var(--text-muted)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {s.display_name.split(',').slice(1).join(',').trim() || 'Location details'}
                    </span>
                  </span>
                  <ChevronRight size={16} strokeWidth={1.5} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                </button>
              ))}

              <div
                style={{
                  padding: '8px 12px',
                  borderTop: '1px solid var(--border)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginTop: '4px',
                  fontSize: '12px',
                  color: 'var(--text-muted)',
                }}
              >
                <span>
                  {suggestions.some((s) => s.isGoogle) ? 'Data from Google' : 'Data from OpenStreetMap'}
                </span>
                <span className="mono">
                  {suggestions.length} {t('map_results')}
                </span>
              </div>
            </>
          ) : !isSearching && externalSearchQuery && externalSearchQuery.length >= 3 ? (
            <div
              style={{
                padding: '20px',
                textAlign: 'center',
                color: 'var(--text-secondary)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <Search size={18} strokeWidth={1.5} style={{ color: 'var(--text-muted)' }} />
              <div style={{ fontSize: '13px', fontWeight: 500 }}>
                {t('map_no_results')} "{externalSearchQuery}"
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                {t('map_try_specific')}
              </div>
            </div>
          ) : null}
        </div>
      )}

      {mapContainer &&
        ReactDOM.createPortal(
          <div ref={mapRef} style={{ width: '100%', height: '100%' }} />,
          mapContainer
        )}
    </>
  );
};

export default MapPicker;
