import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import assert from 'node:assert/strict';

function forbidden(path) {
  const name = basename(path);
  return /(^|\/)(\.wrangler|\.vercel)\//.test(path) ||
    /\.(p8|p12|key|pem|mobileprovision|sqlite(-wal|-shm)?|log)$/.test(name) ||
    (/^\.(env|dev\.vars)(\.|$)/.test(name) && !['.env.example', '.dev.vars.example'].includes(name));
}

function checkExample(text) {
  const seen = new Set();
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const match = /^([A-Z][A-Z_0-9]*)=(.*)$/.exec(line);
    if (!match || seen.has(match[1])) return false;
    seen.add(match[1]);
    if (match[2] && !/^http:\/\/127\.0\.0\.1:\d+$/.test(match[2])) return false;
    if (match[2] && !/_URL$/.test(match[1])) return false;
    if (/^(NEXT_PUBLIC|VITE)_.*(SECRET|TOKEN|PASSWORD|API_KEY)/.test(match[1])) return false;
  }
  return true;
}

assert(forbidden('apps/worker/.dev.vars.preview'));
assert(!forbidden('.env.example'));
assert(!checkExample('SESSION_SECRET=dummy'));
assert(!checkExample('X=\nX='));
assert(!checkExample('NEXT_PUBLIC_ADMIN_SECRET='));
assert(checkExample('API_URL=http://127.0.0.1:8787'));
const paths = execFileSync('git', ['ls-files', '-z'], {encoding: 'utf8'}).split('\0').filter(Boolean);
for (const path of paths) {
  if (forbidden(path) || (/^\.(env|dev\.vars)\.example$/.test(basename(path)) &&
      !checkExample(readFileSync(path, 'utf8')))) {
    console.error('Configuration refusée', path);
    process.exitCode = 1;
  }
}
