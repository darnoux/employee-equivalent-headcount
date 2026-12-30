// Builds schema/profile.schema.json from core/params.json so artifact keys never drift.
// Run: node scripts/build-schema.mjs
import fs from 'node:fs';
import { DEPARTMENTS, EVIDENCE } from '../core/ee.js';

const root = new URL('..', import.meta.url);
const params = JSON.parse(fs.readFileSync(new URL('core/params.json', root), 'utf8'));
const pkg = JSON.parse(fs.readFileSync(new URL('package.json', root), 'utf8'));
const KEYS = Object.keys(params.artifacts);
const COUNTRIES = Object.keys(params.fte_hours_by_country.values);
const count = (max = 1e9) => ({ type: 'number', minimum: 0, maximum: max });
const SEMVER = '^[0-9]{1,3}\\.[0-9]{1,3}\\.[0-9]{1,3}$';
const DATE = '^20[0-9]{2}-[01][0-9]-[0-3][0-9]$';
const source = { type: 'object', additionalProperties: false, required: ['used'], properties: { used: { type: 'boolean' }, coverage: { type: 'number', minimum: 0, maximum: 1 } } };
const dept = {
  type: 'object',
  additionalProperties: false,
  properties: {
    active_hours: count(1e6),
    skills_count: { type: 'integer', minimum: 0, maximum: 100000 },
    artifacts: { type: 'object', additionalProperties: false, properties: Object.fromEntries(KEYS.map(k => [k, count()])) },
    evidence: { type: 'object', additionalProperties: false, properties: Object.fromEntries(['active_hours', ...KEYS].map(k => [k, { type: 'string', enum: EVIDENCE }])) }
  }
};
const schema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: 'https://github.com/darnoux/employee-equivalent-headcount/schema/profile.schema.json',
  title: 'Employee Equivalent Headcount profile (eeh.profile/1), by David Arnoux, heyarnoux.com',
  description: 'Aggregate counts only. Numbers, booleans and fixed values. No paths, names, prompts or free text.',
  type: 'object',
  additionalProperties: false,
  required: ['schema', 'generator', 'method_version', 'window', 'humans', 'sources', 'agents', 'departments'],
  properties: {
    schema: { type: 'string', const: 'eeh.profile/1' },
    generator: {
      type: 'object', additionalProperties: false, required: ['name', 'by', 'url', 'version'],
      properties: {
        name: { type: 'string', const: 'Employee Equivalent Headcount' },
        by: { type: 'string', const: 'David Arnoux' },
        url: { type: 'string', const: 'https://heyarnoux.com' },
        version: { type: 'string', pattern: SEMVER, maxLength: 11 }
      }
    },
    method_version: { type: 'string', pattern: SEMVER, maxLength: 11 },
    archetype: { type: 'string', enum: ['solo_builder', 'agency', 'saas_startup'] },
    window: {
      type: 'object', additionalProperties: false, required: ['days'],
      properties: { from: { type: 'string', pattern: DATE, maxLength: 10 }, to: { type: 'string', pattern: DATE, maxLength: 10 }, days: { type: 'integer', minimum: 1, maximum: 3650 } }
    },
    humans: { type: 'integer', minimum: 1, maximum: 1000000 },
    fte_country: { type: 'string', enum: COUNTRIES },
    sources: {
      type: 'object', additionalProperties: false,
      properties: {
        claude_code: source, codex: source, git: source, self_report: source,
        // Written by `eeh merge`: one entry per merged scan, a fixed label and counts only.
        machines: {
          type: 'array', maxItems: 20,
          items: {
            type: 'object', additionalProperties: false, required: ['label'],
            properties: { label: { type: 'string', pattern: '^machine-[0-9]{1,2}$', maxLength: 10 }, sessions: count(1e7), subagent_runs: count(1e8), commits: count(1e7), prs_merged: count(1e7), duplicates: count(1e9) }
          }
        }
      }
    },
    agents: {
      type: 'object', additionalProperties: false,
      properties: {
        sessions: count(1e7), subagent_runs: count(1e8), active_hours: count(1e7), peak_parallel: count(10000),
        output_tokens: count(1e13), tool_calls: count(1e10)
      }
    },
    departments: { type: 'object', additionalProperties: false, properties: Object.fromEntries(DEPARTMENTS.map(d => [d, dept])) },
    coverage: { type: 'number', minimum: 0, maximum: 1 },
    integrity: { type: 'string', pattern: '^eeh1:[0-9a-f]{16}$', maxLength: 21 }
  }
};
fs.writeFileSync(new URL('schema/profile.schema.json', root), JSON.stringify(schema, null, 2) + '\n');
console.log('schema written:', KEYS.length, 'artifact keys,', COUNTRIES.length, 'countries, generator', pkg.version);
