// Employee Equivalent Headcount
// The commands on the page follow the "People on your team" field, and the scanner accepts every flag they use.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readTeam, scanCommand, mergeCommands, setTeam, teamSize, COMMANDS, DAYS } from '../web/command.js';
import { voice } from '../web/countries.js';

const root = new URL('../', import.meta.url);

test('team size: whole numbers from 1, anything else is refused', () => {
  for (const [v, n] of [['1', 1], ['5', 5], [' 12 ', 12], [7, 7]]) assert.equal(readTeam(v), n);
  for (const v of ['', '0', '-3', '2.5', '1e3', 'five', null, undefined]) assert.equal(readTeam(v), null, String(v));
});

test('the field rewrites every command, a wrong value keeps the last good one', () => {
  const els = ['scan', 'merge'].map(cmd => ({ dataset: { cmd }, innerHTML: '' })), doc = { querySelectorAll: () => els };
  const plain = el => el.innerHTML.replace(/<\/span><span class="cl">/g, '\n').replace(/<[^>]+>/g, '');
  assert.equal(teamSize(), 1);
  assert.ok(setTeam('5', doc));
  assert.equal(plain(els[0]), scanCommand(5));
  assert.equal(scanCommand(), scanCommand(5), 'copy uses the same number');
  assert.equal((plain(els[1]).match(/--humans 5/g) || []).length, 3);
  assert.equal(setTeam('0', doc), false);
  assert.equal(plain(els[0]), scanCommand(5));
  setTeam('1', doc);
  assert.equal(plain(els[1]), COMMANDS.merge(1));
});

test('every machine is scanned over the same window, with flags the scanner knows', () => {
  const [a, b] = mergeCommands(3), win = s => s.match(/--now \S+ --days \d+/)[0];
  assert.equal(win(a), win(b));
  const cli = fs.readFileSync(new URL('cli/index.js', root), 'utf8');
  for (const f of new Set((a + b).match(/--[a-z]+/g))) assert.ok(cli.includes("'" + f + "'"), f);
  assert.ok(cli.includes('days: ' + DAYS), 'the window is the scanner default');
});

test('country claims read as "we"', () => {
  assert.equal(voice('First of the 24 I can estimate in every scenario I ran. I use my data.'), 'First of the 24 we can estimate in every scenario we ran. We use our data.');
  assert.equal(voice('AI in India'), 'AI in India');
});
