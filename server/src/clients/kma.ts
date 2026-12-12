import type { RowDataPacket } from 'mysql2';
import { pool } from '../db/pool.js';
import { env } from '../lib/env.js';
import { fromKst, kstDate, kstDateTime, kstParts, parseKstDateTime } from '../lib/time.js';
import { quotaHit, quotaUsed } from '../services/quota.js';

const BASE_HOURS = [2, 5, 8, 11, 14, 17, 20, 23];
const AVAILABLE_AFTER_MIN = 10;
const ENDPOINT = 'https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0/getVilageFcst';

export interface Base { date: string; time: string } // date 'YYYY-MM-DD', time 'HHMM'

/** now 시점에 받을 수 있는 가장 최근 단기예보 발표본 (발표 +10분 이후 제공) */
export function latestBase(now = new Date()): Base {
  const t = new Date(now.getTime() - AVAILABLE_AFTER_MIN * 60000);
  const p = kstParts(t);
  const h = [...BASE_HOURS].reverse().find((b) => b <= p.hh);
  if (h === undefined) {
    const prev = new Date(fromKst(kstDate(t)).getTime() - 3600000); // 전날 23시
    return { date: kstDate(prev), time: '2300' };
  }
  return { date: kstDate(t), time: String(h).padStart(2, '0') + '00' };
}

export interface HourWeather { sky: number | null; pty: number | null; pop: number | null }

export interface GridWeather {
  base: Base;
  stale: boolean;                      // 최신 발표본이 아닌 이전 발표본으로 응답
  hours: Map<number, HourWeather>;     // key: 예보 시각 epoch ms
}

interface KmaItem { category: string; fcstDate: string; fcstTime: string; fcstValue: string }

async function callApi(nx: number, ny: number, base: Base): Promise<KmaItem[]> {
  const url = new URL(ENDPOINT);
  url.search = new URLSearchParams({
    serviceKey: env.dataGoKrKey, pageNo: '1', numOfRows: '1500', dataType: 'JSON',
    base_date: base.date.replaceAll('-', ''), base_time: base.time, nx: String(nx), ny: String(ny),
  }).toString();
  await quotaHit('KMA');
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  const text = await res.text();
  let body: any;
  try { body = JSON.parse(text); } catch { throw new Error(`기상청 응답이 JSON이 아님: ${text.slice(0, 200)}`); }
  const code = body?.response?.header?.resultCode;
  if (code !== '00') throw new Error(`기상청 오류 ${code}: ${body?.response?.header?.resultMsg}`);
  return body.response.body.items.item as KmaItem[];
}

async function store(nx: number, ny: number, base: Base, items: KmaItem[]): Promise<void> {
  const byHour = new Map<string, HourWeather>();
  for (const it of items) {
    if (!['SKY', 'PTY', 'POP'].includes(it.category)) continue;
    const at = `${it.fcstDate.slice(0, 4)}-${it.fcstDate.slice(4, 6)}-${it.fcstDate.slice(6, 8)} ${it.fcstTime.slice(0, 2)}:00:00`;
    const h = byHour.get(at) ?? { sky: null, pty: null, pop: null };
    const v = Number(it.fcstValue);
    if (it.category === 'SKY') h.sky = v;
    if (it.category === 'PTY') h.pty = v;
    if (it.category === 'POP') h.pop = v;
    byHour.set(at, h);
  }
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const rows = [...byHour].map(([at, h]) => [nx, ny, base.date, base.time, at, h.sky, h.pty, h.pop]);
    if (rows.length) {
      await conn.query('INSERT IGNORE INTO weather_hourly (nx, ny, base_date, base_time, fcst_at, sky, pty, pop) VALUES ?', [rows]);
    }
    await conn.query('INSERT IGNORE INTO weather_fetches (nx, ny, base_date, base_time, fetched_at) VALUES (?, ?, ?, ?, ?)',
      [nx, ny, base.date, base.time, kstDateTime(new Date())]);
    await conn.commit();
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}

async function load(nx: number, ny: number, base: Base): Promise<Map<number, HourWeather>> {
  const [rows] = await pool.query<RowDataPacket[]>(
    'SELECT fcst_at, sky, pty, pop FROM weather_hourly WHERE nx = ? AND ny = ? AND base_date = ? AND base_time = ?',
    [nx, ny, base.date, base.time]);
  return new Map(rows.map((r) => [parseKstDateTime(r.fcst_at).getTime(), { sky: r.sky, pty: r.pty, pop: r.pop }]));
}

async function newestStored(nx: number, ny: number): Promise<Base | null> {
  const [rows] = await pool.query<RowDataPacket[]>(
    'SELECT base_date, base_time FROM weather_fetches WHERE nx = ? AND ny = ? ORDER BY base_date DESC, base_time DESC LIMIT 1', [nx, ny]);
  return rows[0] ? { date: rows[0].base_date, time: rows[0].base_time } : null;
}

async function has(nx: number, ny: number, base: Base): Promise<boolean> {
  const [rows] = await pool.query<RowDataPacket[]>(
    'SELECT 1 FROM weather_fetches WHERE nx = ? AND ny = ? AND base_date = ? AND base_time = ?', [nx, ny, base.date, base.time]);
  return rows.length > 0;
}

export async function quotaAvailable(): Promise<boolean> {
  return (await quotaUsed('KMA')) < env.kmaDailyLimit * 0.95;
}

const inflight = new Map<string, Promise<void>>();

/** 최신 발표본을 캐시에 확보한다 (이미 있으면 호출 없음). 동시 요청은 하나로 합친다. */
export async function ensureFetched(nx: number, ny: number, base = latestBase()): Promise<boolean> {
  if (await has(nx, ny, base)) return true;
  if (!env.dataGoKrKey || !(await quotaAvailable())) return false;
  const key = `${nx},${ny},${base.date},${base.time}`;
  let p = inflight.get(key);
  if (!p) {
    p = callApi(nx, ny, base).then((items) => store(nx, ny, base, items)).finally(() => inflight.delete(key));
    inflight.set(key, p);
  }
  try {
    await p;
    return true;
  } catch (e) {
    console.warn(`[kma] ${key} 수집 실패:`, (e as Error).message);
    return false;
  }
}

async function recordDemand(nx: number, ny: number): Promise<void> {
  await pool.query(
    'INSERT INTO weather_demand (nx, ny, last_requested_at, request_count) VALUES (?, ?, ?, 1) ' +
    'ON DUPLICATE KEY UPDATE last_requested_at = VALUES(last_requested_at), request_count = request_count + 1',
    [nx, ny, kstDateTime(new Date())]);
}

/** 격자의 시간별 예보. 최신 발표본을 못 받으면 저장된 가장 최근 발표본(stale), 그것도 없으면 null */
export async function getGridWeather(nx: number, ny: number): Promise<GridWeather | null> {
  const base = latestBase();
  recordDemand(nx, ny).catch(() => {});
  if (await ensureFetched(nx, ny, base)) return { base, stale: false, hours: await load(nx, ny, base) };
  const prev = await newestStored(nx, ny);
  if (!prev) return null;
  return { base: prev, stale: true, hours: await load(nx, ny, prev) };
}
