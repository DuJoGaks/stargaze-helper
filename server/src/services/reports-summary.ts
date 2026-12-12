import type { RowDataPacket } from 'mysql2';
import { pool } from '../db/pool.js';

export type ReportType = 'CLOSED' | 'NEW_LIGHT' | 'ACCESS' | 'GOOD';
export const REPORT_TYPES: ReportType[] = ['CLOSED', 'NEW_LIGHT', 'ACCESS', 'GOOD'];
export const RECENT_DAYS = 30;

export type ReportCounts = Record<ReportType, number>;
const empty = (): ReportCounts => ({ CLOSED: 0, NEW_LIGHT: 0, ACCESS: 0, GOOD: 0 });

/** 셀별 최근 30일 공개 제보 유형 집계 */
export async function recentReportCounts(cellIds: number[]): Promise<Map<number, ReportCounts>> {
  const out = new Map<number, ReportCounts>(cellIds.map((id) => [id, empty()]));
  if (!cellIds.length) return out;
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT cell_id, type, COUNT(*) AS n FROM reports
     WHERE cell_id IN (?) AND status = 'VISIBLE' AND created_at >= NOW() - INTERVAL ${RECENT_DAYS} DAY
     GROUP BY cell_id, type`, [cellIds]);
  for (const r of rows) out.get(r.cell_id)![r.type as ReportType] = Number(r.n);
  return out;
}
