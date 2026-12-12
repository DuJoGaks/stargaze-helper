import mysql from 'mysql2/promise';
import { env } from '../lib/env.js';

export const pool = mysql.createPool({
  ...env.db,
  connectionLimit: 10,
  timezone: '+09:00',
  dateStrings: true,
  decimalNumbers: true,
});
