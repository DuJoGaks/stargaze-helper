import proj4 from 'proj4';

// EPSG:5179 (Korea 2000 / Unified CS, UTM-K)
const UTMK = '+proj=tmerc +lat_0=38 +lon_0=127.5 +k=0.9996 +x_0=1000000 +y_0=2000000 +ellps=GRS80 +units=m +no_defs';
const toUtmk = proj4('EPSG:4326', UTMK);

export function toUtmkMeters(lat: number, lon: number): { x: number; y: number } {
  const [x, y] = toUtmk.forward([lon, lat]);
  return { x, y };
}

export function cellKeyAt(lat: number, lon: number): { xKm: number; yKm: number; id: number } {
  const { x, y } = toUtmkMeters(lat, lon);
  const xKm = Math.floor(x / 1000);
  const yKm = Math.floor(y / 1000);
  return { xKm, yKm, id: yKm * 10000 + xKm };
}

/** 셀 중심 기준 평면 거리(km). 두 셀 모두 EPSG:5179 정수 좌표 */
export function cellDistanceKm(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

/** 위경도 두 점 사이 거리(m), 하버사인 */
export function haversineM(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371008.8;
  const r = Math.PI / 180;
  const dLat = (lat2 - lat1) * r;
  const dLon = (lon2 - lon1) * r;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/** 셀(1km 사각형)의 네 꼭짓점 위경도 — 지도 하이라이트용 */
export function cellPolygon(xKm: number, yKm: number): [number, number][] {
  const corners: [number, number][] = [[xKm, yKm], [xKm + 1, yKm], [xKm + 1, yKm + 1], [xKm, yKm + 1]];
  return corners.map(([x, y]) => {
    const [lon, lat] = toUtmk.inverse([x * 1000, y * 1000]);
    return [lat, lon];
  });
}
