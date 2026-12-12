import * as A from 'astronomy-engine';
import { addDays, fromKst, HOUR_MS, kstIso } from '../lib/time.js';

const SYNODIC_DAYS = 29.530588;

export interface NightWindow {
  sunset: Date | null;
  astroDusk: Date | null;   // 태양 고도 -18° 하강 통과 (천문박명 끝, 밤 시작)
  astroDawn: Date | null;   // 태양 고도 -18° 상승 통과 (천문박명 시작, 밤 끝)
  sunrise: Date | null;
}

const obs = (lat: number, lon: number) => new A.Observer(lat, lon, 0);
const toDate = (t: A.AstroTime | null) => (t ? t.date : null);

/** 관측일 D의 밤: D 일몰 ~ D+1 일출 */
export function nightWindow(date: string, lat: number, lon: number): NightWindow {
  const o = obs(lat, lon);
  const noon = A.MakeTime(fromKst(date, 12));
  const sunset = A.SearchRiseSet(A.Body.Sun, o, -1, noon, 1);
  const from = sunset ?? noon;
  const astroDusk = A.SearchAltitude(A.Body.Sun, o, -1, from, 1, -18);
  const astroDawn = A.SearchAltitude(A.Body.Sun, o, +1, astroDusk ?? from, 1, -18);
  const sunrise = A.SearchRiseSet(A.Body.Sun, o, +1, astroDawn ?? from, 1);
  return { sunset: toDate(sunset), astroDusk: toDate(astroDusk), astroDawn: toDate(astroDawn), sunrise: toDate(sunrise) };
}

export interface MoonState { altitude: number; illumination: number }

export function moonAt(t: Date, lat: number, lon: number): MoonState {
  const o = obs(lat, lon);
  const time = A.MakeTime(t);
  const eq = A.Equator(A.Body.Moon, time, o, true, true);
  const hor = A.Horizon(time, o, eq.ra, eq.dec, 'normal');
  const illum = A.Illumination(A.Body.Moon, time).phase_fraction;
  return { altitude: hor.altitude, illumination: illum };
}

export function sunAltitude(t: Date, lat: number, lon: number): number {
  const o = obs(lat, lon);
  const time = A.MakeTime(t);
  const eq = A.Equator(A.Body.Sun, time, o, true, true);
  return A.Horizon(time, o, eq.ra, eq.dec, 'normal').altitude;
}

/** 월출·월몰 (D 12시 이후 첫 사건) */
export function moonRiseSet(date: string, lat: number, lon: number): { moonrise: Date | null; moonset: Date | null } {
  const o = obs(lat, lon);
  const noon = A.MakeTime(fromKst(date, 12));
  return {
    moonrise: toDate(A.SearchRiseSet(A.Body.Moon, o, +1, noon, 1)),
    moonset: toDate(A.SearchRiseSet(A.Body.Moon, o, -1, noon, 1)),
  };
}

/** 월령(일). 천문연 값이 없을 때의 대체 계산 */
export function lunarAge(date: string): number {
  const phaseDeg = A.MoonPhase(A.MakeTime(fromKst(date, 21)));
  return Math.round((phaseDeg / 360) * SYNODIC_DAYS * 10) / 10;
}

/** D 일몰 직후 정시 ~ D+1 일출 직전 정시의 1시간 간격 시각 목록 */
export function nightHours(w: NightWindow, date: string): Date[] {
  const start = w.sunset ?? fromKst(date, 18);
  const end = w.sunrise ?? fromKst(addDays(date, 1), 6);
  const out: Date[] = [];
  for (let t = Math.ceil(start.getTime() / HOUR_MS) * HOUR_MS; t <= end.getTime(); t += HOUR_MS) out.push(new Date(t));
  return out;
}

export function isAstroNight(t: Date, w: NightWindow): boolean {
  if (!w.astroDusk || !w.astroDawn) return false;
  return t.getTime() >= w.astroDusk.getTime() && t.getTime() <= w.astroDawn.getTime();
}

export const fmt = (d: Date | null) => (d ? kstIso(d) : null);
