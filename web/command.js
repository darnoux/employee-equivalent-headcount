// Employee Equivalent Headcount
// Every scanner command the page shows, built from one team size. The scanner counts 1 person unless told otherwise,
// so each command carries --humans. Elements with data-cmd show one of COMMANDS and follow the "People on your team" field.
import { BRAND } from './copy.js';

let team = 1;
export const teamSize = () => team;
/** A whole number, 1 or more. Anything else gives null. */
export function readTeam(v) {
  const s = String(v).trim(), n = Number(s);
  return /^\d+$/.test(s) && Number.isSafeInteger(n) && n >= 1 ? n : null;
}

export const DAYS = 90; // the scanner's own default window
const today = () => new Date().toISOString().slice(0, 10);
const cli = brand => (brand.cliPublic ? brand.cli : 'node cli/index.js');

export const scanCommand = (n = team, brand = BRAND) => cli(brand) + ' --humans ' + n;
/** Several machines: the same --now and --days on each one, so the scans cover one window. Then the merge. */
export const mergeCommands = (n = team, o = {}) => {
  const c = cli(o.brand || BRAND), at = ` --humans ${n} --now ${o.now || today()} --days ${DAYS} --ledger --out `;
  return [c + at + 'laptop.json', c + at + 'server.json', `${c} merge laptop.json server.json --humans ${n}`];
};
export const COMMANDS = { scan: n => scanCommand(n), merge: n => mergeCommands(n).join('\n') };

/** One block per command. A flag never breaks across two lines. The text has no user input, only digits and fixed words. */
export const commandHtml = text => text.split('\n').map(l => '<span class="cl">' + l.replace(/--[a-z]+/g, '<span class="fl">$&</span>') + '</span>').join('');

/** Set the team size and rewrite every command on the page. An unusable value changes nothing and returns false. */
export function setTeam(v, doc = document) {
  const n = readTeam(v);
  if (!n) return false;
  team = n;
  doc.querySelectorAll('[data-cmd]').forEach(el => { el.innerHTML = commandHtml(COMMANDS[el.dataset.cmd](n)); });
  return true;
}
