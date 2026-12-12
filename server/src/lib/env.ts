import { config } from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
// src/lib 또는 dist/src/lib 어디서 실행돼도 저장소 루트의 .env를 찾는다
for (const up of ['../../..', '../../../..']) {
  config({ path: path.resolve(here, up, '.env'), quiet: true });
}

function req(name: string): string {
  const v = process.env[name];
  if (v === undefined || v === '') throw new Error(`환경변수 ${name} 가 비어 있습니다 (.env 확인)`);
  return v;
}

/**
 * 공공데이터포털 인증키는 포털 화면에 따라 URL 인코딩된 형태(%2B, %3D 등)로 보이기도 한다.
 * 요청 시 URLSearchParams가 다시 인코딩하므로, 저장된 값이 인코딩된 형태면 먼저 디코딩해 둔다.
 */
export function normalizeServiceKey(raw: string): string {
  const key = raw.trim();
  if (!/%[0-9A-Fa-f]{2}/.test(key)) return key;
  try {
    return decodeURIComponent(key);
  } catch {
    return key;
  }
}

export const env = {
  db: {
    host: process.env.DB_HOST ?? '127.0.0.1',
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER ?? 'stargaze',
    password: process.env.DB_PASSWORD ?? '',
    database: process.env.DB_NAME ?? 'stargaze',
  },
  dataGoKrKey: normalizeServiceKey(process.env.DATA_GO_KR_KEY ?? ''),
  kmaDailyLimit: Number(process.env.KMA_DAILY_LIMIT ?? 10000),
  vworldKey: process.env.VWORLD_KEY ?? '',
  adminToken: () => req('ADMIN_TOKEN'),
  ipHashSalt: () => req('IP_HASH_SALT'),
  port: Number(process.env.PORT ?? 3000),
  storageDir: process.env.STORAGE_DIR ?? '/srv/stargaze',
};
