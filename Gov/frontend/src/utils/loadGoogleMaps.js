let mapsPromise = null;

/**
 * Dynamically load Google Maps Places API only when REACT_APP_GOOGLE_MAPS_API_KEY is explicitly configured.
 */
export function loadGoogleMaps() {
  const apiKey = process.env.REACT_APP_GOOGLE_MAPS_API_KEY;
  if (!apiKey || typeof window === 'undefined') {
    return Promise.resolve(false);
  }
  if (window.google && window.google.maps) {
    return Promise.resolve(true);
  }
  if (mapsPromise) {
    return mapsPromise;
  }

  mapsPromise = new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places`;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(Boolean(window.google && window.google.maps));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });

  return mapsPromise;
}
