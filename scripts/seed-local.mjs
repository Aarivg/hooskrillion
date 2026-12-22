// Loads a bank into the LOCAL dev database (never the live one): the private bank if this machine has
// private/bank.json, else the made-up sample bank. Run once before `npm run dev`.
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { BANK, USING_REAL_BANK } from '../tests/bank-source.mjs';

const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const sql = ['CREATE TABLE IF NOT EXISTS bank (id TEXT PRIMARY KEY, pos INTEGER NOT NULL, data TEXT NOT NULL);', 'DELETE FROM bank;',
  ...BANK.map((p, i) => `INSERT INTO bank (id, pos, data) VALUES (${q(p.id)}, ${i}, ${q(JSON.stringify(p))});`)].join('\n');
const file = join(mkdtempSync(join(tmpdir(), 'hk-')), 'bank.sql');
writeFileSync(file, sql);
execFileSync('npx', ['wrangler', 'd1', 'execute', 'hooskrillion', '--local', `--file=${file}`], { stdio: 'inherit' });
console.log(`local database seeded with the ${USING_REAL_BANK ? 'private' : 'sample'} bank (${BANK.length} prompts)`);
