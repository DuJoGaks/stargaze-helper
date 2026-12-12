import mysql from 'mysql2/promise';
import { env } from '../lib/env.js';

export const pool = mysql.createPool({
  ...env.db,
  connectionLimit: 10,
  timezone: '+09:00',
  dateStrings: true,
  decimalNumbers: true,
});

// NOW()·CURRENT_TIMESTAMP가 KST로 저장·비교되도록 세션 시간대를 맞춘다 (RDS 기본값은 UTC)
pool.pool.on('connection', (conn) => {
  conn.query("SET time_zone = '+09:00'");
});
