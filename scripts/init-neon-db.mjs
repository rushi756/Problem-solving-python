import 'dotenv/config';
import { neon } from '@neondatabase/serverless';
import fs from 'node:fs';
import path from 'node:path';

const url = (process.env.DATABASE_URL || process.env.NEON_DATABASE_URL || '').trim();

if (!url || url.includes('your-neon-host')) {
  console.error('Missing DATABASE_URL in .env. Add your Neon PostgreSQL connection string first.');
  process.exit(1);
}

const schemaPath = path.resolve(process.cwd(), 'database/neon-schema.sql');
const schemaSql = fs.readFileSync(schemaPath, 'utf-8');
const sql = neon(url);

const statements = schemaSql
  .split(';')
  .map((s) => s.trim())
  .filter((s) => s.length > 0 && !s.startsWith('--'));

for (const stmt of statements) {
  await sql.query(stmt);
}

console.log('Neon PostgreSQL schema initialized successfully.');
