// A temporary home folder for scanner tests. The scanner skips projects under /tmp on purpose, and on Linux
// os.tmpdir() is /tmp. This picks a folder the scanner reads and removes it when the test process ends.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SKIPPED = /^\/(private\/)?tmp(\/|$)/; // same places as the rule in cli/scan-git.js
const made = [];
process.on('exit', () => { for (const d of made) fs.rmSync(d, { recursive: true, force: true }); });

/** scanTmp(prefix) -> real path of a new folder outside /tmp. */
export function scanTmp(prefix) {
  const bases = [os.tmpdir(), '/var/tmp', os.homedir()].filter(d => fs.existsSync(d)).map(d => fs.realpathSync(d));
  const base = bases.find(d => !SKIPPED.test(d));
  if (!base) throw new Error('no temporary folder outside /tmp');
  const dir = fs.mkdtempSync(path.join(base, prefix));
  made.push(dir);
  return dir;
}
