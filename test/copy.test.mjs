// Copy sweep for Employee Equivalent Headcount
// Every public text surface follows the house copy rules: no em dash, never the literal ", and",
// no banned words and no "not just" antithesis. Compound hyphens (full-time, run-rate) are allowed.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = new URL('..', import.meta.url);
const exists = p => fs.existsSync(new URL(p, root));
const readText = p => fs.readFileSync(new URL(p, root), 'utf8');

const DOCS = fs.readdirSync(new URL('docs/', root)).filter(f => f.endsWith('.md')).map(f => 'docs/' + f);
const DATA = fs.readdirSync(new URL('web/data/', root)).filter(f => f.endsWith('.json')).map(f => 'web/data/' + f);
export const FILES = [
  'web/copy.js', 'web/meta.js', 'web/bench.js', 'web/agents.js', 'web/examples.js', 'web/countries.js', 'web/views.js', 'web/shared.js', 'web/bars.js', 'web/paths.js', 'web/app.js', 'web/gaps.js', 'web/recs.js', 'cli/index.js',
  'core/reference-org.json', 'README.md', 'CONTRIBUTING.md', 'countries/method.html',
  'companies/data/statements.json', 'companies/ranking.js', 'companies/data/companies.js',
  ...DOCS, ...DATA
];

const BANNED = /\b(seats?|hir(e|es|ed|ing)|unlock(s|ed|ing)?|seamless(ly)?|landscape|delve|harness(es|ed|ing)?|shifts?|game.changer|tapestry|unleash|supercharge|realm|testament)\b/gi;

/** Text a reader can see: JSON string values (minus URLs), or the raw file with URLs removed. */
function visibleText(file) {
  const raw = readText(file);
  if (file.endsWith('.json')) {
    const out = [];
    const walk = v => {
      if (typeof v === 'string') { if (!/^https?:\/\//.test(v)) out.push(v); }
      else if (v && typeof v === 'object') Object.values(v).forEach(walk);
    };
    walk(JSON.parse(raw));
    return out.join('\n');
  }
  return raw
    .replace(/https?:\/\/[^\s)'"`<>]+/g, ' ')
    .replace(/\.(shift|unshift)\(/g, '.x(') // Array methods, not prose
    .replace(/@media[^{]*\{/g, '{');        // CSS orientation queries
}

function hits(file) {
  const text = visibleText(file);
  const out = [];
  text.split('\n').forEach((line, i) => {
    const where = file + ':' + (i + 1) + '  ' + line.trim().slice(0, 140);
    if (line.includes('\u2014')) out.push('em dash  ' + where);
    if (line.includes(', and')) out.push('comma before and  ' + where);
    const b = line.match(BANNED);
    if (b) out.push('banned word "' + b.join('", "') + '"  ' + where);
    if (/\bnot just\b/i.test(line)) out.push('"not just" antithesis  ' + where);
  });
  return out;
}

test('copy sweep covers every listed surface', () => {
  for (const f of FILES) assert.ok(exists(f), 'missing ' + f);
  assert.ok(DOCS.includes('docs/METHOD.md') && DATA.includes('web/data/companies.json'));
});

for (const f of FILES) {
  test('copy rules hold in ' + f, () => {
    const h = hits(f);
    assert.deepEqual(h, [], h.join('\n'));
  });
}

test('the sweep catches what it should', () => {
  const sample = ['one, two, and three', 'a \u2014 b', 'hire an agent', 'unlock growth', 'not just X', 'two seats'];
  for (const s of sample) {
    const caught = s.includes(', and') || s.includes('\u2014') || new RegExp(BANNED.source, 'i').test(s) || /\bnot just\b/i.test(s);
    assert.ok(caught, s);
  }
  assert.ok(!new RegExp(BANNED.source, 'i').test('full-time run-rate'), 'compound hyphens stay allowed');
});
