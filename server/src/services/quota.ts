import type { RowDataPacket } from 'mysql2';
import { pool } from '../db/pool.js';
import { kstDate } from '../lib/time.js';

export type Provider = 'KMA' | 'KASI' | 'VWORLD';

export async function quotaUsed(provider: Provider, now = new Date()): Promise<number> {
  const [rows] = await pool.query<RowDataPacket[]>('SELECT call_count FROM api_quota WHERE date = ? AND provider = ?', [kstDate(now), provider]);
  return (rows[0]?.call_count as number) ?? 0;
}

export async function quotaHit(provider: Provider, now = new Date()): Promise<void> {
  await pool.query(
    'INSERT INTO api_quota (date, provider, call_count) VALUES (?, ?, 1) ON DUPLICATE KEY UPDATE call_count = call_count + 1',
    [kstDate(now), provider],
  );
}
