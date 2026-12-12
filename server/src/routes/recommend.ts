import { Router } from 'express';
import { z } from 'zod';
import { ApiError, wrap } from '../lib/http.js';
import { env } from '../lib/env.js';
import { validateDate } from '../services/night.js';
import { RADII, recommend } from '../services/recommend.js';
import { quotaHit } from '../services/quota.js';
import { latLon } from './cells.js';

export const recommendRouter = Router();

recommendRouter.get('/recommendations', wrap(async (req, res) => {
  const q = latLon.extend({
    radius: z.coerce.number().refine((r) => (RADII as readonly number[]).includes(r), '10, 20, 30, 50 중 하나'),
    date: z.string().optional(),
  }).parse(req.query);
  res.json(await recommend(q.lat, q.lon, q.radius, validateDate(q.date)));
}));

/** VWorld 검색 API 프록시 (키 숨김). 장소·주소 결과를 합쳐 최대 8개 */
recommendRouter.get('/geocode', wrap(async (req, res) => {
  const { q } = z.object({ q: z.string().trim().min(2).max(50) }).parse(req.query);
  if (!env.vworldKey) throw new ApiError(503, 'GEOCODE_UNAVAILABLE', '주소 검색을 사용할 수 없습니다 (VWorld 키 미설정)');
  const search = async (type: 'place' | 'address') => {
    const url = new URL('https://api.vworld.kr/req/search');
    url.search = new URLSearchParams({
      service: 'search', request: 'search', version: '2.0', crs: 'EPSG:4326', size: '5', page: '1',
      query: q, type, format: 'json', errorformat: 'json', key: env.vworldKey,
      ...(type === 'address' ? { category: 'road' } : {}),
    }).toString();
    await quotaHit('VWORLD');
    const r = await fetch(url, { signal: AbortSignal.timeout(5000) });
    const j: any = await r.json();
    const items: any[] = j?.response?.result?.items ?? [];
    return items.map((it) => ({
      label: it.title ?? it.address?.road ?? it.address?.parcel ?? q,
      sub: it.address?.road ?? it.address?.parcel ?? '',
      lat: Number(it.point?.y), lon: Number(it.point?.x),
    })).filter((x) => Number.isFinite(x.lat) && Number.isFinite(x.lon));
  };
  const [place, addr] = await Promise.all([search('place').catch(() => []), search('address').catch(() => [])]);
  res.json({ items: [...place, ...addr].slice(0, 8) });
}));
