// Employee Equivalent Headcount
// The two blocks both views print: the headline with its pen stroke and the definition.
import { esc } from './iso.js';
import { COPY } from './copy.js';

/** One loose pen stroke under the name. Stretches with the text (preserveAspectRatio none). */
const UNDERLINE = '<svg class="h1-ul" viewBox="0 0 300 24" preserveAspectRatio="none" aria-hidden="true" focusable="false">' +
  '<path d="M2 6 C40 1 92 12 148 5 S248 1 298 7" stroke-width="3.2"/></svg>';

export const titleHtml = (lead, name) => `<h1><span class="h1-lead">${esc(lead)}</span> <span class="h1-name">${esc(name)}${UNDERLINE}</span></h1>`;

/** The definition. hours = params.fte_hours_year.value. o.note adds one more sentence, the company view passes meta.floors from its data. */
export const definitionHtml = (hours, o = {}) => `<p class="defn"><b>${esc(COPY.define.unit(hours.toLocaleString('en-US')))}</b> ${esc(COPY.define.eeh)}${o.note ? ' ' + esc(o.note) : ''}</p>`;
