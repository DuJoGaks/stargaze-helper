import { api, qs, type GeocodeItem } from './api';

// VWorld는 해외 IP(이 서버는 미국 리전)를 차단하므로, 국내 사용자 브라우저에서 JSONP로 직접 호출한다.
// 키는 VWorld에 등록한 서비스 URL에서만 동작하며 배경지도 타일 URL로도 이미 노출되는 값이다.
let seq = 0;

function jsonp<T>(url: string, timeoutMs = 6000): Promise<T> {
  return new Promise((resolve, reject) => {
    const name = `__vw_cb_${Date.now()}_${seq++}`;
    const script = document.createElement('script');
    const w = window as unknown as Record<string, unknown>;
    const done = () => { delete w[name]; script.remove(); clearTimeout(timer); };
    const timer = setTimeout(() => { done(); reject(new Error('timeout')); }, timeoutMs);
    w[name] = (data: T) => { done(); resolve(data); };
    script.onerror = () => { done(); reject(new Error('load error')); };
    script.src = `${url}&callback=${name}`;
    document.head.appendChild(script);
  });
}

interface VwItem { title?: string; address?: { road?: string; parcel?: string }; point?: { x: string; y: string } }

async function vworldSearch(key: string, q: string, type: 'place' | 'address'): Promise<GeocodeItem[]> {
  const params = qs({
    service: 'search', request: 'search', version: '2.0', crs: 'EPSG:4326', size: 5, page: 1,
    query: q, type, format: 'json', errorformat: 'json', key, category: type === 'address' ? 'road' : undefined,
  });
  const j = await jsonp<{ response?: { status?: string; result?: { items?: VwItem[] } } }>(`https://api.vworld.kr/req/search?${params}`);
  return (j.response?.result?.items ?? []).map((it) => ({
    label: it.title ?? it.address?.road ?? it.address?.parcel ?? q,
    sub: it.address?.road ?? it.address?.parcel ?? '',
    lat: Number(it.point?.y), lon: Number(it.point?.x),
  })).filter((x) => Number.isFinite(x.lat) && Number.isFinite(x.lon));
}

export async function geocode(q: string, key: string | null): Promise<GeocodeItem[]> {
  if (key) {
    try {
      const [place, addr] = await Promise.all([
        vworldSearch(key, q, 'place').catch(() => [] as GeocodeItem[]),
        vworldSearch(key, q, 'address').catch(() => [] as GeocodeItem[]),
      ]);
      if (place.length || addr.length) return [...place, ...addr].slice(0, 8);
    } catch { /* 서버 경유로 재시도 */ }
  }
  return (await api<{ items: GeocodeItem[] }>(`/geocode?${qs({ q })}`)).items;
}
