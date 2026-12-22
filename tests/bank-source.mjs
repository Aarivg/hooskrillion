// Which bank the tests run against: the real one if this machine has private/bank.json (the owner's
// copy), otherwise the made-up sample bank. CI and anyone cloning the public repo get the sample.
import { existsSync, readFileSync } from 'node:fs';
import { SAMPLE_BANK } from './fixtures/sample-bank.mjs';

const real = new URL('../private/bank.json', import.meta.url);
export const USING_REAL_BANK = existsSync(real) && !process.env.SAMPLE_BANK;
export const BANK = USING_REAL_BANK ? JSON.parse(readFileSync(real, 'utf8')) : SAMPLE_BANK;
