import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import sharp from 'sharp';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { pool } from '../db/pool.js';
import { env } from '../lib/env.js';
import { haversineM } from '../lib/grid.js';
import { ApiError } from '../lib/http.js';
import { kstIso, parseKstDateTime } from '../lib/time.js';
import { getCell } from './cells.js';
import { RECENT_DAYS, type ReportType } from './reports-summary.js';

export const RATE_WINDOW_MIN = 10;
export const RATE_MAX = 3;
export const HIDE_AT_FLAGS = 3;
export const ONSITE_RADIUS_M = 1500;

export const hashIp = (ip: string) => createHash('sha256').update(env.ipHashSalt() + ip).digest('hex');

export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

const photoUrl = (key: string | null) => (key ? `/photos/${key}` : null);

function toJson(r: RowDataPacket) {
  const created = parseKstDateTime(r.created_at);
  return {
    id: Number(r.id),
    cellId: r.cell_id,
    type: r.type as ReportType,
    body: r.body,
    nickname: r.nickname,
    onsiteVerified: !!r.onsite_verified,
    photoUrl: photoUrl(r.photo_key),
    createdAt: kstIso(created),
    edited: r.updated_at !== r.created_at,
    recent: Date.now() - created.getTime() <= RECENT_DAYS * 86400e3,
    ...(r.status ? { status: r.status, flagCount: r.flag_count } : {}),
  };
}

export async function listReports(cellId: number, page: number, size: number) {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT id, cell_id, type, body, nickname, onsite_verified, photo_key, created_at, updated_at FROM reports
     WHERE cell_id = ? AND status = 'VISIBLE' ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`,
    [cellId, size + 1, (page - 1) * size]);
  return { items: rows.slice(0, size).map(toJson), hasMore: rows.length > size };
}

async function savePhoto(buf: Buffer): Promise<string> {
  // 회전 보정 후 재인코딩: sharp는 기본적으로 EXIF(위치 포함) 메타데이터를 버린다
  const out = await sharp(buf, { failOn: 'error' }).rotate()
    .resize(1600, 1600, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer();
  const month = new Date().toISOString().slice(0, 7).replace('-', '');
  const key = `${month}/${randomUUID()}.jpg`;
  const file = path.join(env.storageDir, 'photos', key);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, out);
  return key;
}

export interface NewReport {
  cellId: number; type: ReportType; body: string; nickname: string; password: string;
  position?: { lat: number; lon: number }; photo?: Buffer;
}

export async function createReport(input: NewReport, ip: string) {
  const cell = await getCell(input.cellId);
  const ipHash = hashIp(ip);
  const [[recent]] = await pool.query<RowDataPacket[]>(
    `SELECT COUNT(*) AS n FROM reports WHERE ip_hash = ? AND created_at >= NOW() - INTERVAL ${RATE_WINDOW_MIN} MINUTE`, [ipHash]);
  if (Number(recent.n) >= RATE_MAX) {
    throw new ApiError(429, 'RATE_LIMITED', `${RATE_WINDOW_MIN}분에 ${RATE_MAX}건까지 작성할 수 있습니다. 잠시 후 다시 시도해 주세요`);
  }
  // 현장 인증: 거리만 저장하고 좌표는 버린다
  const dist = input.position ? Math.round(haversineM(input.position.lat, input.position.lon, cell.lat, cell.lon)) : null;
  const verified = dist !== null && dist <= ONSITE_RADIUS_M;
  let photoKey: string | null = null;
  if (input.photo) {
    try { photoKey = await savePhoto(input.photo); } catch { throw new ApiError(400, 'BAD_PHOTO', '사진을 읽을 수 없습니다 (JPG·PNG·WEBP)'); }
  }
  const hash = await bcrypt.hash(input.password, 10);
  const [res] = await pool.query<ResultSetHeader>(
    `INSERT INTO reports (cell_id, type, body, nickname, password_hash, ip_hash, onsite_distance_m, onsite_verified, photo_key)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [cell.id, input.type, input.body, input.nickname, hash, ipHash, dist, verified, photoKey]);
  return { id: res.insertId, onsiteVerified: verified };
}

async function checkPassword(id: number, password: string): Promise<RowDataPacket> {
  const [[r]] = await pool.query<RowDataPacket[]>("SELECT id, password_hash, photo_key FROM reports WHERE id = ? AND status <> 'DELETED'", [id]);
  if (!r) throw new ApiError(404, 'REPORT_NOT_FOUND', '제보를 찾을 수 없습니다');
  if (!(await bcrypt.compare(password, r.password_hash))) throw new ApiError(403, 'WRONG_PASSWORD', '비밀번호가 맞지 않습니다');
  return r;
}

export async function updateReport(id: number, password: string, patch: { type?: ReportType; body?: string }) {
  await checkPassword(id, password);
  const sets: string[] = [], vals: unknown[] = [];
  if (patch.type) { sets.push('type = ?'); vals.push(patch.type); }
  if (patch.body) { sets.push('body = ?'); vals.push(patch.body); }
  if (sets.length) await pool.query(`UPDATE reports SET ${sets.join(', ')} WHERE id = ?`, [...vals, id]);
}

export async function deleteReport(id: number, password: string) {
  const r = await checkPassword(id, password);
  await pool.query("UPDATE reports SET status = 'DELETED', updated_at = updated_at WHERE id = ?", [id]);
  if (r.photo_key) await fs.rm(path.join(env.storageDir, 'photos', r.photo_key), { force: true });
}

export async function flagReport(id: number, ip: string, reason?: string) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[r]] = await conn.query<RowDataPacket[]>("SELECT status FROM reports WHERE id = ? FOR UPDATE", [id]);
    if (!r || r.status === 'DELETED') throw new ApiError(404, 'REPORT_NOT_FOUND', '제보를 찾을 수 없습니다');
    const [ins] = await conn.query<ResultSetHeader>('INSERT IGNORE INTO report_flags (report_id, ip_hash, reason) VALUES (?, ?, ?)', [id, hashIp(ip), reason ?? null]);
    if (ins.affectedRows === 0) throw new ApiError(409, 'ALREADY_FLAGGED', '이미 신고한 제보입니다');
    await conn.query(
      `UPDATE reports SET flag_count = flag_count + 1, updated_at = updated_at,
         status = IF(status = 'VISIBLE' AND flag_count + 1 >= ?, 'HIDDEN', status) WHERE id = ?`, [HIDE_AT_FLAGS, id]);
    await conn.commit();
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}

export async function reportBadges(minLat: number, minLon: number, maxLat: number, maxLon: number) {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT c.id, c.lat, c.lon, r.type, COUNT(*) AS n FROM reports r JOIN cells c ON c.id = r.cell_id
     WHERE r.status = 'VISIBLE' AND r.created_at >= NOW() - INTERVAL ${RECENT_DAYS} DAY
       AND c.lat BETWEEN ? AND ? AND c.lon BETWEEN ? AND ?
     GROUP BY c.id, c.lat, c.lon, r.type LIMIT 2000`, [minLat, maxLat, minLon, maxLon]);
  const byCell = new Map<number, { cellId: number; lat: number; lon: number; counts: Record<ReportType, number> }>();
  for (const r of rows) {
    const e = byCell.get(r.id) ?? { cellId: r.id, lat: r.lat, lon: r.lon, counts: { CLOSED: 0, NEW_LIGHT: 0, ACCESS: 0, GOOD: 0 } };
    e.counts[r.type as ReportType] = Number(r.n);
    byCell.set(r.id, e);
  }
  return { items: [...byCell.values()] };
}

export async function adminList(status: 'HIDDEN' | 'VISIBLE' | 'DELETED') {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT id, cell_id, type, body, nickname, onsite_verified, photo_key, status, flag_count, created_at, updated_at
     FROM reports WHERE status = ? ORDER BY updated_at DESC LIMIT 200`, [status]);
  return { items: rows.map(toJson) };
}

export async function adminSetStatus(id: number, status: 'VISIBLE' | 'DELETED') {
  // 복구 시 신고 수를 0으로 되돌린다. 이미 신고한 IP는 report_flags에 남아 다시 신고할 수 없다
  const [res] = await pool.query<ResultSetHeader>(
    `UPDATE reports SET status = ?, flag_count = IF(? = 'VISIBLE', 0, flag_count), updated_at = updated_at WHERE id = ?`, [status, status, id]);
  if (res.affectedRows === 0) throw new ApiError(404, 'REPORT_NOT_FOUND', '제보를 찾을 수 없습니다');
}
