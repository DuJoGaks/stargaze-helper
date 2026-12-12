import type { RowDataPacket } from 'mysql2';
import { getGridWeather, type GridWeather } from '../clients/kma.js';
import { pool } from '../db/pool.js';
import { cellDistanceKm, haversineM, toUtmkMeters } from '../lib/grid.js';
import { kstIso } from '../lib/time.js';
import { nightWindow } from './astro.js';
import { CELL_COLUMNS, cellName, type Cell } from './cells.js';
import { evaluateNight, type NightEval } from './night.js';
import { recentReportCounts } from './reports-summary.js';

export const RADII = [10, 20, 30, 50] as const;
const CANDIDATES = 50;
const TOP_N = 5;
const MIN_SEPARATION_KM = 3;

export async function candidates(lat: number, lon: number, radiusKm: number): Promise<Cell[]> {
  const { x, y } = toUtmkMeters(lat, lon);
  const ox = x / 1000, oy = y / 1000;
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT ${CELL_COLUMNS} FROM cells
     WHERE restricted = FALSE AND x_km BETWEEN ? AND ? AND y_km BETWEEN ? AND ?
       AND POW(x_km + 0.5 - ?, 2) + POW(y_km + 0.5 - ?, 2) <= ?
     ORDER BY sky_brightness ASC LIMIT ?`,
    [Math.floor(ox - radiusKm), Math.ceil(ox + radiusKm), Math.floor(oy - radiusKm), Math.ceil(oy + radiusKm), ox, oy, radiusKm ** 2, CANDIDATES]);
  return rows as Cell[];
}

/** 동시 실행 수 제한 map */
async function mapLimit<T, R>(items: T[], limit: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  }));
  return out;
}

export async function weatherForCells(cells: Pick<Cell, 'nx' | 'ny'>[]): Promise<Map<string, GridWeather | null>> {
  const keys = [...new Set(cells.map((c) => `${c.nx},${c.ny}`))];
  const results = await mapLimit(keys, 6, (k) => {
    const [nx, ny] = k.split(',').map(Number);
    return getGridWeather(nx, ny);
  });
  return new Map(keys.map((k, i) => [k, results[i]]));
}

export function breakdown(e: NightEval, lightGrade: number) {
  const h = e.best;
  return h ? { lightGrade, light: h.light, sky: h.sky, moon: Math.round(h.moon * 100) / 100, skyCode: h.skyCode } : { lightGrade };
}

export async function recommend(lat: number, lon: number, radiusKm: number, date: string) {
  const cands = await candidates(lat, lon, radiusKm);
  const weather = await weatherForCells(cands);
  const window = nightWindow(date, lat, lon); // 반경 50km 안에서는 박명 시각 차이가 수 분 이내라 출발지 기준 하나로 계산

  const evals = cands.map((c) => ({ cell: c, e: evaluateNight(c, window, date, weather.get(`${c.nx},${c.ny}`) ?? null) }));
  const weatherList = [...weather.values()];
  const weatherUnavailable = weatherList.length > 0 && weatherList.every((w) => w === null);
  const weatherStale = weatherList.some((w) => w?.stale);

  // 날씨 정보가 있으면 통합 점수, 없으면 맑은 하늘 가정 점수로 정렬
  const key = (x: (typeof evals)[number]) => (weatherUnavailable ? x.e.clearSkyScore : x.e.score ?? -1);
  evals.sort((a, b) => key(b) - key(a) || a.cell.skyBrightness - b.cell.skyBrightness);

  const picked: typeof evals = [];
  for (const x of evals) {
    if (picked.length >= TOP_N) break;
    if (picked.every((p) => cellDistanceKm(p.cell.xKm, p.cell.yKm, x.cell.xKm, x.cell.yKm) >= MIN_SEPARATION_KM)) picked.push(x);
  }
  const counts = await recentReportCounts(picked.map((p) => p.cell.id));
  const bases = weatherList.filter((w): w is GridWeather => !!w).map((w) => `${w.base.date} ${w.base.time}`).sort();

  return {
    date,
    origin: { lat, lon },
    radiusKm,
    weatherStale,
    weatherUnavailable,
    weatherBase: bases.at(-1) ?? null,
    night: { astroDusk: window.astroDusk && kstIso(window.astroDusk), astroDawn: window.astroDawn && kstIso(window.astroDawn) },
    allZero: !weatherUnavailable && picked.length > 0 && picked.every((p) => (p.e.score ?? 0) === 0),
    items: picked.map(({ cell, e }) => ({
      cellId: cell.id,
      name: cellName(cell),
      lat: cell.lat,
      lon: cell.lon,
      distanceKm: Math.round(haversineM(lat, lon, cell.lat, cell.lon) / 100) / 10,
      score: e.score,
      clearSkyScore: e.clearSkyScore,
      bestWindow: e.bestWindow && { from: kstIso(e.bestWindow.from), to: kstIso(e.bestWindow.to) },
      breakdown: breakdown(e, cell.lightGrade),
      recentReports: counts.get(cell.id),
    })),
  };
}
