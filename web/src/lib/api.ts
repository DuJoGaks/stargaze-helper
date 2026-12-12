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
