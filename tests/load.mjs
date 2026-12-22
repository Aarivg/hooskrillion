// Loads the game's pure logic (no DOM) into a sandbox, with the test bank, so tests can call it.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { BANK } from './bank-source.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const files = ['js/tiers.js', 'js/answers.js', 'js/match.js', 'js/shuffle.js', 'js/safety.js'];

export function load(bank = BANK) {
  const ctx = { console, BANK_IN: JSON.parse(JSON.stringify(bank)) };
  vm.createContext(ctx);
  const src = files.map((f) => readFileSync(join(root, f), 'utf8')).join('\n;\n');
  return vm.runInContext(`${src}\n;setBank(BANK_IN);({P,TIERS,TMAP,setBank,validPrompt,match,norm,SAFE,pick7,planDay,hash,GRP,GROUPS})`, ctx);
}
