import { XMLParser } from 'fast-xml-parser';
import { env } from '../lib/env.js';
import { quotaHit } from '../services/quota.js';

const BASE = 'https://apis.data.go.kr/B090041/openapi/service';
const parser = new XMLParser({ parseTagValue: false });

async function call(path: string, params: Record<string, string>): Promise<Record<string, string>> {
  if (!env.dataGoKrKey) throw new Error('DATA_GO_KR_KEY 미설정');
  const url = new URL(`${BASE}/${path}`);
  url.search = new URLSearchParams({ serviceKey: env.dataGoKrKey, ...params }).toString();
  await quotaHit('KASI');
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  const xml = await res.text();
  const doc = parser.parse(xml);
  const header = doc?.response?.header;
  if (header?.resultCode !== '00') throw new Error(`천문연 오류 ${header?.resultCode ?? res.status}: ${header?.resultMsg ?? xml.slice(0, 200)}`);
  const item = doc.response.body?.items?.item;
  const first = Array.isArray(item) ? item[0] : item;
  if (!first) throw new Error('천문연 응답에 항목 없음');
  return first as Record<string, string>;
}

/** 월령 (LunPhInfoService) */
export async function fetchLunarAge(date: string): Promise<number> {
  const [y, m, d] = date.split('-');
  const it = await call('LunPhInfoService/getLunPhInfo', { solYear: y, solMonth: m, solDay: d });
  const v = Number(it.lunAge);
  if (!Number.isFinite(v)) throw new Error('lunAge 파싱 실패');
  return v;
}

/** 'HHMM', 'HHMMSS', ' 0746 ', '----' → 'HH:MM' | null */
export function hhmm(v: unknown): string | null {
  const s = String(v ?? '').trim();
  if (!/^\d{4}/.test(s)) return null;
  return `${s.slice(0, 2)}:${s.slice(2, 4)}`;
}

export interface RiseSet {
  sunrise: string | null; sunset: string | null; moonrise: string | null; moonset: string | null;
  astm: string | null; aste: string | null;
}

/** 위치별 해달 출몰시각 (RiseSetInfoService, 위경도 10진수) */
export async function fetchRiseSet(date: string, lat: number, lon: number): Promise<RiseSet> {
  const it = await call('RiseSetInfoService/getLCRiseSetInfo', {
    locdate: date.replaceAll('-', ''), longitude: lon.toFixed(4), latitude: lat.toFixed(4), dnYn: 'Y',
  });
  return {
    sunrise: hhmm(it.sunrise), sunset: hhmm(it.sunset), moonrise: hhmm(it.moonrise), moonset: hhmm(it.moonset),
    astm: hhmm(it.astm), aste: hhmm(it.aste),
  };
}
