import type { RowDataPacket } from 'mysql2';
import { ensureFetched, latestBase, quotaAvailable } from '../clients/kma.js';
import { pool } from '../db/pool.js';
import { env } from '../lib/env.js';
import { addDays, kstDate } from '../lib/time.js';
import { getLunarAge } from '../services/timeline.js';

const WARM_TOP = 300;

/** 최근 7일 많이 조회된 기상 격자를 새 발표본으로 미리 받아 둔다 */
export async function weatherWarm(): Promise<string> {
  if (!env.dataGoKrKey) return 'weather-warm: DATA_GO_KR_KEY 미설정으로 건너뜀';
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT nx, ny FROM weather_demand WHERE last_requested_at >= NOW() - INTERVAL 7 DAY
     ORDER BY request_count DESC LIMIT ?`, [WARM_TOP]);
  const base = latestBase();
  let ok = 0, fail = 0;
  for (const r of rows) {
    if (!(await quotaAvailable())) break;
    (await ensureFetched(r.nx, r.ny, base)) ? ok++ : fail++;
  }
  return `weather-warm ${base.date} ${base.time}: 대상 ${rows.length}, 성공 ${ok}, 실패 ${fail}`;
}

/** 오늘~+3일 월령 미리 수집 */
export async function moonDaily(): Promise<string> {
  const today = kstDate(new Date());
  const out: string[] = [];
  for (let i = 0; i <= 3; i++) {
    const d = addDays(today, i);
    const r = await getLunarAge(d);
    out.push(`${d}=${r.value}(${r.source})`);
  }
  return `moon-daily: ${out.join(', ')}`;
}

/** 오래된 캐시 정리 */
export async function cleanup(): Promise<string> {
  const today = kstDate(new Date());
  const [w] = await pool.query<any>('DELETE FROM weather_hourly WHERE base_date < ?', [addDays(today, -2)]);
  await pool.query('DELETE FROM weather_fetches WHERE base_date < ?', [addDays(today, -2)]);
  const [a] = await pool.query<any>('DELETE FROM astro_events WHERE date < ?', [addDays(today, -2)]);
  await pool.query('DELETE FROM moon_daily WHERE date < ?', [addDays(today, -30)]);
  await pool.query('DELETE FROM api_quota WHERE date < ?', [addDays(today, -90)]);
  await pool.query('DELETE FROM weather_demand WHERE last_requested_at < NOW() - INTERVAL 30 DAY');
  return `cleanup: 예보 ${w.affectedRows}행, 출몰 ${a.affectedRows}행 삭제`;
}

export type JobName = 'weather-warm' | 'moon-daily' | 'cleanup';

export const JOBS: Record<JobName, { cron: string; run: () => Promise<string> }> = {
  'weather-warm': { cron: '15 2,5,8,11,14,17,20,23 * * *', run: weatherWarm },
  'moon-daily': { cron: '10 0 * * *', run: moonDaily },
  cleanup: { cron: '0 4 * * *', run: cleanup },
};
