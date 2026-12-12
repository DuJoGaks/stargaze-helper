import { describe, expect, it } from 'vitest';
import { hourScore } from '../src/services/score.js';

// 기획서 4.3절 계산 예시
describe('hourScore — 기획서 4.3 예시', () => {
  it('A: 2등급·맑음·조도0.6 고도30° → 81.5', () => {
    expect(hourScore({ lightGrade: 2, sky: 1, pty: 0, moonAlt: 30, moonIllum: 0.6 }).score).toBe(81.5);
  });
  it('B: 1등급·구름많음·달 없음 → 82', () => {
    expect(hourScore({ lightGrade: 1, sky: 3, pty: 0, moonAlt: -10, moonIllum: 0.9 }).score).toBe(82);
  });
  it('C: 4등급·맑음·보름달 고도60° → 45.2', () => {
    expect(hourScore({ lightGrade: 4, sky: 1, pty: 0, moonAlt: 60, moonIllum: 1 }).score).toBe(45.2);
  });
  it('D: 흐림 → 0 (게이트)', () => {
    const s = hourScore({ lightGrade: 1, sky: 4, pty: 0, moonAlt: -5, moonIllum: 0 });
    expect(s.score).toBe(0);
    expect(s.gated).toBe(true);
  });
  it('E: 강수 → 0 (게이트)', () => {
    expect(hourScore({ lightGrade: 1, sky: 1, pty: 1, moonAlt: -5, moonIllum: 0 }).score).toBe(0);
  });
  it('예보 없음 → null', () => {
    expect(hourScore({ lightGrade: 1, sky: null, pty: null, moonAlt: -5, moonIllum: 0 }).score).toBeNull();
  });
});
