// 한국 표준시(KST, UTC+9, 서머타임 없음) 계산 헬퍼. 서버 TZ와 무관하게 동작한다.
const KST_MS = 9 * 3600 * 1000;

export interface KstParts { y: number; m: number; d: number; hh: number; mm: number }

export function kstParts(t: Date): KstParts {
  const k = new Date(t.getTime() + KST_MS);
  return { y: k.getUTCFullYear(), m: k.getUTCMonth() + 1, d: k.getUTCDate(), hh: k.getUTCHours(), mm: k.getUTCMinutes() };
}

const p2 = (n: number) => String(n).padStart(2, '0');

/** KST 'YYYY-MM-DD' */
export function kstDate(t: Date): string {
  const p = kstParts(t);
  return `${p.y}-${p2(p.m)}-${p2(p.d)}`;
}

/** KST 'YYYY-MM-DD HH:mm:00' (MySQL DATETIME 저장용) */
export function kstDateTime(t: Date): string {
  const p = kstParts(t);
  return `${kstDate(t)} ${p2(p.hh)}:${p2(p.mm)}:00`;
}

/** KST ISO 문자열 '2026-12-13T01:00+09:00' (API 응답용) */
export function kstIso(t: Date): string {
  const p = kstParts(t);
  return `${kstDate(t)}T${p2(p.hh)}:${p2(p.mm)}+09:00`;
}

/** KST 날짜·시각 → Date */
export function fromKst(date: string, hh = 0, mm = 0): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, hh, mm) - KST_MS);
}

/** 'YYYY-MM-DD HH:mm:ss' (KST DATETIME 문자열) → Date */
export function parseKstDateTime(s: string): Date {
  const [date, time = '00:00'] = s.split(/[ T]/);
  const [hh, mm] = time.split(':').map(Number);
  return fromKst(date, hh, mm);
}

export function addDays(date: string, n: number): string {
  return kstDate(new Date(fromKst(date, 12).getTime() + n * 86400000));
}

export const HOUR_MS = 3600 * 1000;
