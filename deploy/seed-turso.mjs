/**
 * seed-turso.mjs — copy the verified local SQLite database into a hosted
 * Turso/libSQL database. Run AFTER setting DATABASE_URL + DATABASE_AUTH_TOKEN.
 *
 *   cd /home/user/linkernx
 *   node deploy/seed-turso.mjs
 *
 * Idempotent: uses INSERT OR REPLACE, so re-running cannot duplicate rows.
 * Reads from deploy/data-export.json (a dump of the live DB) so the local
 * SQLite file is never touched.
 */
import { createClient } from '@libsql/client';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const url = process.env.DATABASE_URL;
const authToken = process.env.DATABASE_AUTH_TOKEN;

if (!url || !authToken) {
  console.error('Missing DATABASE_URL / DATABASE_AUTH_TOKEN.');
  console.error('Get them from: turso db show linkernx --url && turso db tokens create linkernx');
  process.exit(1);
}

const dumpPath = path.join(__dirname, 'data-export.json');
if (!fs.existsSync(dumpPath)) {
  console.error('deploy/data-export.json not found. Run the export step first.');
  process.exit(1);
}
const dump = JSON.parse(fs.readFileSync(dumpPath, 'utf8'));

const db = createClient({ url, authToken });

// 1) create schema — reuse the app's own DDL by importing db.js in file mode,
//    then replaying the schema text. Simplest reliable path: read the local
//    DB's sqlite_master and recreate it remotely.
const srcDb = createClient({ url: 'file:' + path.join(__dirname, '..', 'server', 'data', 'linkernx.db') });
const schema = await srcDb.execute(
  "SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 1 WHEN 'index' THEN 2 ELSE 3 END"
);
console.log('schema objects to create:', schema.rows.length);

for (const row of schema.rows) {
  try {
    await db.execute(row.sql);
  } catch (e) {
    if (!/already exists/i.test(e.message)) console.warn('  !', row.name, e.message.slice(0, 80));
  }
}
console.log('schema ready');

// 2) copy rows table by table, preserving ids
let total = 0;
for (const [table, rows] of Object.entries(dump.tables)) {
  if (!rows.length) continue;
  const cols = Object.keys(rows[0]);
  const sql = `INSERT OR REPLACE INTO "${table}" (${cols.map(c => `"${c}"`).join(',')}) VALUES (${cols.map(() => '?').join(',')})`;
  for (const r of rows) {
    await db.execute({ sql, args: cols.map(c => (r[c] === null || r[c] === undefined ? null : r[c])) });
    total++;
  }
  console.log(`  ${table.padEnd(24)} ${rows.length} rows`);
}

// 3) verify
const check = await db.execute('SELECT COUNT(*) c FROM products');
const users = await db.execute('SELECT COUNT(*) c FROM users');
console.log(`\nDone. rows copied: ${total}`);
console.log(`products in cloud DB: ${check.rows[0].c} | users: ${users.rows[0].c}`);
console.log('Admin login unchanged: abuhuzaifasnote@gmail.com');
