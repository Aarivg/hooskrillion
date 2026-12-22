// Turns the private answer bank into SQL to paste into the D1 console (Cloudflare dashboard → Storage &
// databases → D1 → hooskrillion → Console). The live game picks changes up within 10 minutes; no deploy.
//
//   node scripts/bank-sql.mjs                 every prompt (upsert)
//   node scripts/bank-sql.mjs lake dmb        only these prompt ids
//   node scripts/bank-sql.mjs --file my.json  read another bank file (default: private/bank.json)
//
// Rules: add new prompts at the end of the bank file; never rename, reorder or remove a prompt, because
// saved days refer to prompts by id. Each prompt needs exactly one tier-6 answer (the day's gem).
import { readFileSync } from 'node:fs';
import { load } from '../tests/load.mjs';

const args = process.argv.slice(2);
const fi = args.indexOf('--file');
const file = fi >= 0 ? args.splice(fi, 2)[1] : new URL('../private/bank.json', import.meta.url);
const bank = JSON.parse(readFileSync(file, 'utf8'));
const { validPrompt, P } = load(bank);
const bad = bank.filter((p) => !validPrompt(p)).map((p) => p && p.id);
if (bad.length) { console.error(`fix these prompts first (need exactly one tier-6 answer): ${bad.join(', ')}`); process.exit(1); }
if (new Set(bank.map((p) => p.id)).size !== bank.length) { console.error('duplicate prompt ids'); process.exit(1); }
for (const p of P) {                                       // the same alias check the tests run
  const seen = new Map();
  for (const [k, e] of p.keys) { if (seen.has(k) && seen.get(k) !== e) { console.error(`${p.id}: "${k}" matches two answers`); process.exit(1); } seen.set(k, e); }
}
const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const pick = args.length ? bank.map((p, i) => [p, i]).filter(([p]) => args.includes(p.id)) : bank.map((p, i) => [p, i]);
if (!pick.length) { console.error('no matching prompt ids'); process.exit(1); }
for (const [p, i] of pick) console.log(`INSERT INTO bank (id, pos, data) VALUES (${q(p.id)}, ${i}, ${q(JSON.stringify(p))}) ON CONFLICT (id) DO UPDATE SET data = excluded.data;`);
