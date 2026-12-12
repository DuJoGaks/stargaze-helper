import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import { env } from '../lib/env.js';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../db/migrations');

const conn = await mysql.createConnection({ ...env.db, multipleStatements: true });
await conn.query('CREATE TABLE IF NOT EXISTS schema_migrations (name VARCHAR(100) PRIMARY KEY, applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)');
const [rows] = await conn.query('SELECT name FROM schema_migrations');
const done = new Set((rows as { name: string }[]).map((r) => r.name));
for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
  if (done.has(file)) continue;
  console.log(`적용: ${file}`);
  await conn.query(fs.readFileSync(path.join(dir, file), 'utf8'));
  await conn.query('INSERT INTO schema_migrations (name) VALUES (?)', [file]);
}
await conn.end();
console.log('마이그레이션 완료');
