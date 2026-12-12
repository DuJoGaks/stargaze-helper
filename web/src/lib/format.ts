// KST ISO('2026-12-13T01:00+09:00')에서 시:분만 뽑는다
export const hm = (iso: string) => iso.slice(11, 16);
export const hour = (iso: string) => iso.slice(11, 13) + '시';

export function windowText(w: { from: string; to: string } | null): string {
  if (!w) return '—';
  return `${hm(w.from)}–${hm(w.to)}`;
}

/** KST 기준 오늘부터 n일 뒤 'YYYY-MM-DD' */
export function kstDay(n: number): string {
  const t = new Date(Date.now() + 9 * 3600e3 + n * 86400e3);
  return t.toISOString().slice(0, 10);
}

export const SKY_TEXT: Record<number, string> = { 1: '맑음', 3: '구름많음', 4: '흐림' };

export function scoreClass(s: number | null): string {
  if (s === null) return 'score-na';
  if (s >= 70) return 'score-good';
  if (s >= 40) return 'score-mid';
  return 'score-bad';
}

export const kakaoRoute = (name: string, lat: number, lon: number) =>
  `https://map.kakao.com/link/to/${encodeURIComponent(name)},${lat},${lon}`;
