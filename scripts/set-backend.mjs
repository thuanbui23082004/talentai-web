import { readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const targets = { local: 'http://localhost:8000/api/v1', vps: 'https://api.talentai.me/api/v1' };
const mode = process.argv[2];
if (!Object.hasOwn(targets, mode)) throw new Error('Usage: node scripts/set-backend.mjs local|vps [--check] [--port <local-port>]');
const path = fileURLToPath(new URL('../.env.local', import.meta.url));
const text = readFileSync(path, 'utf8');
const matches = [...text.matchAll(/^BACKEND_API_URL=([^\r\n]*)/gm)];
if (matches.length !== 1) throw new Error('Expected exactly one BACKEND_API_URL in .env.local.');
const portIndex = process.argv.indexOf('--port');
const port = portIndex < 0 ? null : process.argv[portIndex + 1];
if (portIndex >= 0 && (mode !== 'local' || !/^\d+$/.test(port ?? '') || Number(port) < 1 || Number(port) > 65535)) {
  throw new Error('--port requires a local TCP port between 1 and 65535.');
}
const next = port === null ? targets[mode] : `http://localhost:${Number(port)}/api/v1`;
if (process.argv.includes('--check')) {
  console.log(JSON.stringify({ selected: mode, current: matches[0][1], target: next, changed: matches[0][1] !== next }));
} else if (matches[0][1] !== next) {
  // One fixed private backup; no secrets or other settings are printed or changed.
  copyFileSync(path, path + '.before-backend-switch');
  writeFileSync(path, text.replace(/^BACKEND_API_URL=[^\r\n]*/m, 'BACKEND_API_URL=' + next));
  console.log('BACKEND_API_URL=' + next);
  console.log('Existing per-module data modes preserved. Next dev reloads .env.local; sign in again for this Backend.');
} else {
  console.log('Already configured: ' + next);
}
console.log('This URL is shared by authentication and every module running in real mode, including Candidate/Employer.');
