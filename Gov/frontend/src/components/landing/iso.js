/** Isometric projection: x runs down-right, y runs down-left, z runs up. */
const TILE = 40;

export const project = (x, y, z = 0) => [(x - y) * TILE, (x + y) * (TILE / 2) - z * TILE];

const fmt = (n) => Math.round(n * 10) / 10;

export const polygon = (points) =>
  `M${points.map(([x, y, z]) => project(x, y, z).map(fmt).join(' ')).join('L')}Z`;

export const line = (points) =>
  `M${points.map(([x, y, z]) => project(x, y, z).map(fmt).join(' ')).join('L')}`;

/** Path data for the three visible faces of a box. */
export function boxFaces({ x, y, z = 0, w, d, h }) {
  const top = z + h;
  return {
    left: polygon([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, top], [x, y + d, top]]),
    right: polygon([[x + w, y + d, z], [x + w, y, z], [x + w, y, top], [x + w, y + d, top]]),
    top: polygon([[x, y, top], [x + w, y, top], [x + w, y + d, top], [x, y + d, top]]),
  };
}

/** Window quads for both visible faces, split into lit and unlit path data. */
export function windowPaths({ x, y, z = 0, w, d, h, seed = 1, litShare = 0.6 }) {
  let state = seed * 7919;
  const random = () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
  const lit = [];
  const unlit = [];
  const rows = Math.max(1, Math.floor((h - 0.25) / 0.52));

  const addFace = (length, pointAt) => {
    const columns = Math.max(2, Math.round(length / 0.48));
    const step = length / columns;
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < columns; col += 1) {
        const a = col * step + step * 0.26;
        const b = (col + 1) * step - step * 0.26;
        const low = z + 0.24 + row * 0.52;
        const high = low + 0.29;
        const quad = polygon([pointAt(a, low), pointAt(b, low), pointAt(b, high), pointAt(a, high)]);
        (random() < litShare ? lit : unlit).push(quad);
      }
    }
  };

  addFace(w, (along, height) => [x + along, y + d, height]);
  addFace(d, (along, height) => [x + w, y + d - along, height]);
  return { lit: lit.join(''), unlit: unlit.join('') };
}
