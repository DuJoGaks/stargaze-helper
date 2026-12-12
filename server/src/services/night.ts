import type { GridWeather } from '../clients/kma.js';
import { addDays, kstDate } from '../lib/time.js';
import { ApiError } from '../lib/http.js';
import { fmt, isAstroNight, moonAt, nightHours, type NightWindow } from './astro.js';
import { clearSkyScore, hourScore, type HourScore } from './score.js';

export interface HourEval extends HourScore {
  at: Date;
  isAstroNight: boolean;
  skyCode: number | null;
  ptyCode: number | null;
  pop: number | null;
  moonAlt: number;
  moonIllum: number;
}

export interface NightEval {
  hours: HourEval[];
  score: number | null;              // 천문박명 구간 시간별 점수의 최댓값
  bestWindow: { from: Date; to: Date } | null;
  best: HourEval | null;
  clearSkyScore: number;             // 날씨가 맑다고 가정한 최고 점수 (날씨 정보 없을 때 참고)
}

export const MAX_DAYS_AHEAD = 2;

/** 오늘 ~ +2일만 허용 */
export function validateDate(date: string | undefined, now = new Date()): string {
  const today = kstDate(now);
  const d = date ?? today;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || d < today || d > addDays(today, MAX_DAYS_AHEAD)) {
    throw new ApiError(400, 'DATE_OUT_OF_RANGE', `날짜는 ${today} ~ ${addDays(today, MAX_DAYS_AHEAD)} 사이여야 합니다`);
  }
  return d;
}

export function evaluateNight(
  cell: { lat: number; lon: number; lightGrade: number },
  window: NightWindow, date: string, weather: GridWeather | null,
): NightEval {
  const hours: HourEval[] = nightHours(window, date).map((at) => {
    const m = moonAt(at, cell.lat, cell.lon);
    const w = weather?.hours.get(at.getTime());
    const s = hourScore({ lightGrade: cell.lightGrade, sky: w?.sky ?? null, pty: w?.pty ?? null, moonAlt: m.altitude, moonIllum: m.illumination });
    return { ...s, at, isAstroNight: isAstroNight(at, window), skyCode: w?.sky ?? null, ptyCode: w?.pty ?? null, pop: w?.pop ?? null, moonAlt: m.altitude, moonIllum: m.illumination };
  });

  const night = hours.filter((h) => h.isAstroNight);
  const scored = night.filter((h) => h.score !== null);
  const clear = night.length ? Math.max(...night.map((h) => clearSkyScore(cell.lightGrade, h.moonAlt, h.moonIllum))) : 0;
  if (!scored.length) {
    // 예보가 없으면 맑은 하늘을 가정했을 때 가장 좋은 시각을 분해 표시용으로 쓴다
    const clearBest = night.reduce<HourEval | null>((b, h) =>
      !b || clearSkyScore(cell.lightGrade, h.moonAlt, h.moonIllum) > clearSkyScore(cell.lightGrade, b.moonAlt, b.moonIllum) ? h : b, null);
    return { hours, score: null, bestWindow: null, best: clearBest, clearSkyScore: clear };
  }

  const max = Math.max(...scored.map((h) => h.score!));
  const best = scored.find((h) => h.score === max)!;
  // 최고점과 같은 점수가 연속되는 구간
  let i = night.indexOf(best);
  let j = i;
  while (j + 1 < night.length && night[j + 1].score === max) j++;
  const to = new Date(Math.min(night[j].at.getTime() + 3600e3, window.astroDawn!.getTime()));
  return { hours, score: max, bestWindow: { from: best.at, to }, best, clearSkyScore: clear };
}

export function windowJson(w: NightWindow) {
  return { sunset: fmt(w.sunset), astroDusk: fmt(w.astroDusk), astroDawn: fmt(w.astroDawn), sunrise: fmt(w.sunrise) };
}
