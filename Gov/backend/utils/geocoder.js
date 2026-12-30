const axios = require('axios');
const logger = require('./logger');

const TIMEOUT_MS = 3500;
const CACHE_MS = 24 * 60 * 60 * 1000;
const CACHE_ENTRIES = 1000;
const NOMINATIM_GAP_MS = 1100;

const cache = new Map();
let nominatimQueue = Promise.resolve();

async function cached(key, load) {
  const hit = cache.get(key);
  if (hit && hit.until > Date.now()) return hit.value;
  const value = await load();
  if (cache.size >= CACHE_ENTRIES) cache.delete(cache.keys().next().value);
  cache.set(key, { value, until: Date.now() + CACHE_MS });
  return value;
}

/** The public Nominatim service allows one request a second and wants the application identified. */
function nominatim(path, params) {
  const run = nominatimQueue.then(() =>
    axios.get(`${process.env.NOMINATIM_URL || 'https://nominatim.openstreetmap.org'}${path}`, {
      params: { format: 'json', addressdetails: 1, ...params },
      headers: { 'User-Agent': process.env.NOMINATIM_USER_AGENT || 'CiviSmart/1.2' },
      timeout: TIMEOUT_MS,
    })
  );
  nominatimQueue = run.catch(() => {}).then(() => new Promise((r) => setTimeout(r, NOMINATIM_GAP_MS)));
  return run.then((response) => response.data);
}

async function google(params) {
  const { data } = await axios.get('https://maps.googleapis.com/maps/api/geocode/json', {
    params: { ...params, key: process.env.GOOGLE_MAPS_API_KEY },
    timeout: TIMEOUT_MS,
  });
  if (!['OK', 'ZERO_RESULTS'].includes(data.status)) throw new Error(`Google geocoding: ${data.status}`);
  return data.results;
}

/** Use Google when a key is set, and fall back to Nominatim. */
async function withFallback(viaGoogle, viaNominatim) {
  if (process.env.GOOGLE_MAPS_API_KEY) {
    try {
      return await viaGoogle();
    } catch (err) {
      logger.warn('Google geocoding failed; using Nominatim', { error: err.message });
    }
  }
  return viaNominatim();
}

function shortAddress(result) {
  const a = result.address || {};
  const parts = [
    a.house_number,
    a.road,
    a.suburb || a.neighbourhood,
    a.city_district,
    a.city || a.town || a.village,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(', ') : result.display_name || null;
}

/** Coordinates to an address, or null when nothing is known there. */
const reverseGeocode = (latitude, longitude) =>
  cached(`r:${latitude.toFixed(5)},${longitude.toFixed(5)}`, () =>
    withFallback(
      async () => (await google({ latlng: `${latitude},${longitude}` }))[0]?.formatted_address || null,
      async () => shortAddress(await nominatim('/reverse', { lat: latitude, lon: longitude, zoom: 18 }))
    )
  );

/** Address text to up to five places in India. */
const searchPlaces = (query) =>
  cached(`s:${query.toLowerCase()}`, () =>
    withFallback(
      async () =>
        (await google({ address: query, components: 'country:IN' })).slice(0, 5).map((r) => ({
          label: r.formatted_address,
          latitude: r.geometry.location.lat,
          longitude: r.geometry.location.lng,
        })),
      async () =>
        (await nominatim('/search', { q: query, limit: 5, countrycodes: 'in' })).map((r) => ({
          label: r.display_name,
          latitude: Number(r.lat),
          longitude: Number(r.lon),
        }))
    )
  );

module.exports = { reverseGeocode, searchPlaces };
