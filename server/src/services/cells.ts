import type { RowDataPacket } from 'mysql2';
import { pool } from '../db/pool.js';
import { cellKeyAt, cellPolygon } from '../lib/grid.js';
import { ApiError } from '../lib/http.js';

export interface Cell {
  id: number;
  xKm: number;
  yKm: number;
  lat: number;
  lon: number;
  nx: number;
  ny: number;
  sido: string | null;
  sigungu: string | null;
  emd: string | null;
  skyBrightness: number;
  lightGrade: number;
}

export const CELL_COLUMNS =
  'id, x_km AS xKm, y_km AS yKm, lat, lon, kma_nx AS nx, kma_ny AS ny, sido, sigungu, emd, sky_brightness AS skyBrightness, lp_grade AS lightGrade';

export function cellName(c: Pick<Cell, 'id' | 'sido' | 'sigungu' | 'emd'>): string {
  const sido = (c.sido ?? '').replace(/(특별자치도|특별자치시|특별시|광역시)$/, '').replace(/도$/, '') || c.sido;
  return [sido, c.sigungu, c.emd].filter(Boolean).join(' ') + ` #${c.id}`;
}

export async function getCell(id: number): Promise<Cell> {
  const [rows] = await pool.query<RowDataPacket[]>(`SELECT ${CELL_COLUMNS} FROM cells WHERE id = ?`, [id]);
  if (!rows[0]) throw new ApiError(404, 'CELL_NOT_FOUND', '셀을 찾을 수 없습니다');
  return rows[0] as Cell;
}

export async function getCellAt(lat: number, lon: number): Promise<Cell> {
  const { id } = cellKeyAt(lat, lon);
  try {
    return await getCell(id);
  } catch (e) {
    if (e instanceof ApiError) throw new ApiError(404, 'OUT_OF_COVERAGE', '서비스 범위(남한 육지) 밖입니다');
    throw e;
  }
}

export function cellSummary(c: Cell) {
  return {
    cellId: c.id,
    name: cellName(c),
    lat: c.lat,
    lon: c.lon,
    lightGrade: c.lightGrade,
    polygon: cellPolygon(c.xKm, c.yKm),
  };
}

export async function activeDataset(): Promise<{ tilePath: string; product: string; year: number } | null> {
  const [rows] = await pool.query<RowDataPacket[]>(
    'SELECT tile_path AS tilePath, product, data_year AS year FROM light_datasets WHERE is_active = TRUE LIMIT 1',
  );
  return (rows[0] as { tilePath: string; product: string; year: number }) ?? null;
}
