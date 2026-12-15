/** Small geometry helpers for candidate generation and privacy (HANDOFF §6.2, §7). */

export interface LatLng {
  lat: number;
  lng: number;
}

const R_KM = 6371;
const toRad = (d: number) => (d * Math.PI) / 180;

export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R_KM * Math.asin(Math.sqrt(h));
}

export function centroid(points: LatLng[]): LatLng {
  if (points.length === 0) throw new Error("centroid of no points");
  const s = points.reduce((acc, p) => ({ lat: acc.lat + p.lat, lng: acc.lng + p.lng }), { lat: 0, lng: 0 });
  return { lat: s.lat / points.length, lng: s.lng / points.length };
}

/** Largest distance (km) from the centroid to any point: used to scale search radius and probe spacing. */
export function spreadKm(points: LatLng[]): number {
  const c = centroid(points);
  return Math.max(0, ...points.map((p) => haversineKm(c, p)));
}

/** A 3×3 grid of probe points centered on `center`, `spacingKm` apart. Center is first. */
export function probeGrid(center: LatLng, spacingKm: number): LatLng[] {
  const dLat = spacingKm / 111.32;
  const dLng = spacingKm / (111.32 * Math.cos(toRad(center.lat)));
  const pts: LatLng[] = [center];
  for (const i of [-1, 0, 1])
    for (const j of [-1, 0, 1]) if (i !== 0 || j !== 0) pts.push({ lat: center.lat + i * dLat, lng: center.lng + j * dLng });
  return pts;
}

/**
 * Pick the probe with the lowest worst-case travel time.
 * `worstCase[k]` = max over participants of minutes to probe k (null = someone can't reach it).
 */
export function bestProbe(probes: LatLng[], worstCase: (number | null)[]): LatLng {
  let best = -1;
  for (let k = 0; k < probes.length; k++) {
    const v = worstCase[k];
    if (v == null) continue;
    if (best === -1 || v < worstCase[best]!) best = k;
  }
  return best === -1 ? probes[0]! : probes[best]!;
}

/** Rough, shareable area: rounds to a ~1 km grid (0.01°). Never expose exact starts to others. */
export function approximate(p: LatLng, step = 0.01): LatLng {
  const r = (x: number) => Math.round(Math.round(x / step) * step * 1e6) / 1e6;
  return { lat: r(p.lat), lng: r(p.lng) };
}

/** Index of the candidate nearest the geographic midpoint (centroid) of the starts: the naive baseline. */
export function nearestToCentroid(starts: LatLng[], candidates: LatLng[]): number {
  if (candidates.length === 0) return -1;
  const c = centroid(starts);
  let best = 0;
  for (let k = 1; k < candidates.length; k++)
    if (haversineKm(c, candidates[k]!) < haversineKm(c, candidates[best]!)) best = k;
  return best;
}
