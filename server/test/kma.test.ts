import { describe, expect, it } from 'vitest';
import { latestBase } from '../src/clients/kma.js';
import { hhmm } from '../src/clients/kasi.js';
import { fromKst } from '../src/lib/time.js';

describe('latestBase (발표 +10분 이후 제공)', () => {
  it('02:09에는 전날 23시 발표본', () => {
    expect(latestBase(fromKst('2026-12-12', 2, 9))).toEqual({ date: '2026-12-11', time: '2300' });
  });
  it('02:10부터 당일 02시 발표본', () => {
    expect(latestBase(fromKst('2026-12-12', 2, 10))).toEqual({ date: '2026-12-12', time: '0200' });
  });
  it('00:30에는 전날 23시', () => {
    expect(latestBase(fromKst('2026-12-12', 0, 30))).toEqual({ date: '2026-12-11', time: '2300' });
  });
  it('16:59에는 14시, 17:10에는 17시', () => {
    expect(latestBase(fromKst('2026-12-12', 16, 59)).time).toBe('1400');
    expect(latestBase(fromKst('2026-12-12', 17, 10)).time).toBe('1700');
  });
  it('23:15에는 당일 23시', () => {
    expect(latestBase(fromKst('2026-12-12', 23, 15))).toEqual({ date: '2026-12-12', time: '2300' });
  });
});

describe('hhmm', () => {
  it('천문연 시각 문자열 변환', () => {
    expect(hhmm('0746')).toBe('07:46');
    expect(hhmm('055906')).toBe('05:59');
    expect(hhmm(' 1812 ')).toBe('18:12');
    expect(hhmm('----')).toBeNull();
    expect(hhmm(undefined)).toBeNull();
  });
});
