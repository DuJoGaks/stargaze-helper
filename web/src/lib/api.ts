export interface ApiErrorBody { error: { code: string; message: string } }

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, init);
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const e = (body as ApiErrorBody | null)?.error;
    throw new ApiError(res.status, e?.code ?? 'HTTP_' + res.status, e?.message ?? '요청 실패');
  }
  return body as T;
}

export const qs = (o: Record<string, string | number | undefined>) =>
  new URLSearchParams(Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)])).toString();

export interface AppConfig {
  lightTiles: { url: string; product: string; year: number; maxNativeZoom: number } | null;
  vworldKey: string | null;
}

export interface CellSummary {
  cellId: number;
  name: string;
  lat: number;
  lon: number;
  lightGrade: number;
  polygon: [number, number][];
}

export type ReportType = 'CLOSED' | 'NEW_LIGHT' | 'ACCESS' | 'GOOD';
export type ReportCounts = Record<ReportType, number>;

export interface Breakdown { lightGrade: number; light?: number; sky?: number | null; moon?: number; skyCode?: number | null }

export interface RecItem {
  cellId: number;
  name: string;
  lat: number;
  lon: number;
  distanceKm: number;
  score: number | null;
  clearSkyScore: number;
  bestWindow: { from: string; to: string } | null;
  breakdown: Breakdown;
  recentReports: ReportCounts;
}

export interface RecResponse {
  date: string;
  origin: { lat: number; lon: number };
  radiusKm: number;
  weatherStale: boolean;
  weatherUnavailable: boolean;
  weatherBase: string | null;
  allZero: boolean;
  items: RecItem[];
}

export interface CellDetail extends CellSummary {
  date: string;
  score: number | null;
  clearSkyScore: number;
  bestWindow: { from: string; to: string } | null;
  breakdown: Breakdown;
  weatherStale: boolean;
  weatherUnavailable: boolean;
  recentReports: ReportCounts;
}

export interface GeocodeItem { label: string; sub: string; lat: number; lon: number }

export interface TimelineHour {
  at: string; sky: number | null; pty: number | null; pop: number | null;
  moonAlt: number; moonIllum: number; isAstroNight: boolean; score: number | null; gated: boolean;
}

export interface Timeline {
  cellId: number;
  date: string;
  sun: { sunset: string | null; astroDusk: string | null; astroDawn: string | null; sunrise: string | null; source: 'KASI' | 'COMPUTED' };
  moon: { lunAge: number; lunAgeSource: 'KASI' | 'COMPUTED'; moonrise: string | null; moonset: string | null; source: 'KASI' | 'COMPUTED' };
  weather: { base: string; stale: boolean } | null;
  score: number | null;
  bestWindow: { from: string; to: string } | null;
  hours: TimelineHour[];
}

export interface Report {
  id: number; cellId: number; type: ReportType; body: string; nickname: string;
  onsiteVerified: boolean; photoUrl: string | null; createdAt: string; edited: boolean; recent: boolean;
  status?: 'VISIBLE' | 'HIDDEN' | 'DELETED'; flagCount?: number;
}

export interface BadgeCell { cellId: number; lat: number; lon: number; counts: ReportCounts }

export const jsonInit = (method: string, body: unknown, headers: Record<string, string> = {}): RequestInit =>
  ({ method, headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
