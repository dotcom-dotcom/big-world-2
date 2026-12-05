'use strict';
// Import bản sao JSON lấy từ GET /api/db?c=rank&limit=50 vào Supabase.
// Chạy: RANK_BACKUP_FILE=rank-backup.json node scripts/import-rank.js
const fs = require('fs');
const { Pool } = require('pg');
if (!process.env.DATABASE_URL) throw new Error('Thiếu DATABASE_URL');
const file = process.env.RANK_BACKUP_FILE || 'rank-backup.json';
const backup = JSON.parse(fs.readFileSync(file, 'utf8'));
if (!Array.isArray(backup.docs)) throw new Error('File backup không có mảng docs hợp lệ');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
(async () => {
  await pool.query('CREATE TABLE IF NOT EXISTS rank_players (uid text PRIMARY KEY, data jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())');
  let count = 0;
  for (const row of backup.docs) {
    if (!/^[a-z0-9]{6,40}$/i.test(row.id) || !row.data || typeof row.data !== 'object') throw new Error('Bản ghi không hợp lệ: ' + row.id);
    await pool.query('INSERT INTO rank_players (uid, data) VALUES ($1, $2::jsonb) ON CONFLICT (uid) DO UPDATE SET data = EXCLUDED.data, updated_at = now()', [row.id, JSON.stringify(row.data)]);
    count++;
  }
  console.log('Đã nhập ' + count + ' hồ sơ rank.');
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => pool.end());
