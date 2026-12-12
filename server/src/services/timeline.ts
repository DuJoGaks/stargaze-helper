import type { RowDataPacket } from 'mysql2';
import { fetchLunarAge, fetchRiseSet, type RiseSet } from '../clients/kasi.js';
import { getGridWeather } from '../clients/kma.js';
import { pool } from '../db/pool.js';
import { addDays, fromKst, kstDateTime, kstIso } from '../lib/time.js';
import { fmt, lunarAge, moonRiseSet, nightWindow } from './astro.js';
import type { Cell } from './cells.js';
import { evaluateNight, windowJson } from './night.js';

/** 셀·날짜별 천문연 출몰시각 (캐시 → API). 실패하면 null */
async function riseSet(cell: Cell, date: string): Promise<RiseSet | null> {
  const [rows] = await pool.query<RowDataPacket[]>(
    'SELECT sunrise, sunset, moonrise, moonset, astm, aste FROM astro_events WHERE cell_id = ? AND date = ?', [cell.id, date]);
  if (rows[0]) return rows[0] as RiseSet;
  try {
    const r = await fetchRiseSet(date, cell.lat, cell.lon);
    await pool.query(
      'INSERT IGNORE INTO astro_events (cell_id, date, sunset, aste, astm, sunrise, moonrise, moonset, source, fetched_at) VALUES (?,?,?,?,?,?,?,?,?,?)',
      [cell.id, date, r.sunset, r.aste, r.astm, r.sunrise, r.moonrise, r.moonset, 'KASI', kstDateTime(new Date())]);
    return r;
  } catch (e) {
    console.warn('[kasi] 출몰시각 실패:', (e as Error).message);
    return null;
  }
}

/** 월령: moon_daily 캐시 → 천문연 → 자체 계산 */
export async function getLunarAge(date: string): Promise<{ value: number; source: 'KASI' | 'COMPUTED' }> {
  const [rows] = await pool.query<RowDataPacket[]>('SELECT lun_age, source FROM moon_daily WHERE date = ?', [date]);
  if (rows[0]) return { value: Number(rows[0].lun_age), source: rows[0].source };
  try {
    const v = await fetchLunarAge(date);
    await pool.query('INSERT IGNORE INTO moon_daily (date, lun_age, source) VALUES (?, ?, ?)', [date, v, 'KASI']);
    return { value: v, source: 'KASI' };
  } catch {
    return { value: lunarAge(date), source: 'COMPUTED' };
  }
}

const at = (date: string, hhmm: string | null) => {
  if (!hhmm) return null;
  const [h, m] = hhmm.split(':').map(Number);
  return fromKst(date, h, m);
};

export async function timeline(cell: Cell, date: string) {
  const next = addDays(date, 1);
  const window = nightWindow(date, cell.lat, cell.lon);
  const [weather, kasiD, kasiN, age] = await Promise.all([
    getGridWeather(cell.nx, cell.ny), riseSet(cell, date), riseSet(cell, next), getLunarAge(date),
  ]);
  const e = evaluateNight(cell, window, date, weather);

  const kasi = kasiD && kasiN;
  const sun = kasi
    ? { sunset: fmt(at(date, kasiD.sunset)), astroDusk: fmt(at(date, kasiD.aste)), astroDawn: fmt(at(next, kasiN.astm)), sunrise: fmt(at(next, kasiN.sunrise)), source: 'KASI' }
    : { ...windowJson(window), source: 'COMPUTED' };

  // 밤(일몰~다음 날 일출) 동안의 월출·월몰
  const start = window.sunset ?? fromKst(date, 18);
  const end = window.sunrise ?? fromKst(next, 7);
  const inNight = (d: Date | null) => d && d >= start && d <= end ? d : null;
  let moonrise: Date | null, moonset: Date | null;
  if (kasi) {
    moonrise = inNight(at(date, kasiD.moonrise)) ?? inNight(at(next, kasiN.moonrise));
    moonset = inNight(at(date, kasiD.moonset)) ?? inNight(at(next, kasiN.moonset));
  } else {
    const m = moonRiseSet(date, cell.lat, cell.lon);
    moonrise = inNight(m.moonrise);
    moonset = inNight(m.moonset);
  }

  return {
    cellId: cell.id,
    date,
    sun,
    scoringWindow: windowJson(window), // 점수 계산에 쓴 천문박명 구간 (자체 계산)
    moon: { lunAge: age.value, lunAgeSource: age.source, moonrise: fmt(moonrise), moonset: fmt(moonset), source: kasi ? 'KASI' : 'COMPUTED' },
    weather: weather ? { base: `${weather.base.date} ${weather.base.time}`, stale: weather.stale } : null,
    score: e.score,
    bestWindow: e.bestWindow && { from: kstIso(e.bestWindow.from), to: kstIso(e.bestWindow.to) },
    hours: e.hours.map((h) => ({
      at: kstIso(h.at),
      sky: h.skyCode,
      pty: h.ptyCode,
      pop: h.pop,
      moonAlt: Math.round(h.moonAlt * 10) / 10,
      moonIllum: Math.round(h.moonIllum * 100) / 100,
      isAstroNight: h.isAstroNight,
      score: h.isAstroNight ? h.score : null,
      gated: h.gated,
    })),
  };
}
