import { describe, expect, it } from 'vitest';
import { isAstroNight, moonAt, nightHours, nightWindow } from '../src/services/astro.js';
import { kstIso } from '../src/lib/time.js';

const SEOUL = [37.5665, 126.978] as const;

describe('nightWindow', () => {
  it('서울 동지 무렵: 일몰 17시대, 천문박명 끝 18시대, 일출 07시대', () => {
    const w = nightWindow('2026-12-21', ...SEOUL);
    expect(kstIso(w.sunset!)).toMatch(/2026-12-21T17:1\d/);
    expect(kstIso(w.astroDusk!)).toMatch(/2026-12-21T18:[45]\d/);
    expect(kstIso(w.sunrise!)).toMatch(/2026-12-22T07:4\d/);
  });
  it('하지에도 천문박명 구간이 존재 (위도 38° 이하)', () => {
    const w = nightWindow('2026-06-21', ...SEOUL);
    expect(w.astroDusk && w.astroDawn).toBeTruthy();
    expect(w.astroDawn!.getTime() - w.astroDusk!.getTime()).toBeGreaterThan(4 * 3600e3);
  });
  it('밤 시간 목록은 정시이며 박명 판정과 일관', () => {
    const w = nightWindow('2026-12-12', ...SEOUL);
    const hours = nightHours(w, '2026-12-12');
    expect(hours.every((h) => h.getTime() % 3600e3 === 0)).toBe(true);
    expect(isAstroNight(hours[0], w)).toBe(false); // 일몰 직후는 박명
    expect(hours.some((h) => isAstroNight(h, w))).toBe(true);
  });
});

describe('moonAt', () => {
  it('고도 −90~90°, 조도 0~1', () => {
    const m = moonAt(new Date('2026-12-24T12:00:00Z'), ...SEOUL);
    expect(Math.abs(m.altitude)).toBeLessThanOrEqual(90);
    expect(m.illumination).toBeGreaterThanOrEqual(0);
    expect(m.illumination).toBeLessThanOrEqual(1);
  });
});
