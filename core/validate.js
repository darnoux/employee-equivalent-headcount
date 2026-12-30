// Tiny zero-dependency JSON Schema subset validator for EEH profiles, by David Arnoux · heyarnoux.com
// Supports: type, const, enum, properties, required, additionalProperties (false or schema),
// minimum, maximum, maxLength, pattern, items, maxItems. Used by the CLI, the web app and the leaderboard Action.
// Privacy rule: every string in a profile must match an enum, a const or a pattern. Free text is rejected.

function typeOf(v) {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  if (typeof v === 'number') return Number.isInteger(v) ? 'integer' : 'number';
  return typeof v;
}

function typeMatches(want, v) {
  const t = typeOf(v);
  const list = Array.isArray(want) ? want : [want];
  return list.some(w => w === t || (w === 'number' && t === 'integer'));
}

function walk(schema, v, path, errors) {
  if (errors.length > 50) return;
  if (schema.type && !typeMatches(schema.type, v)) { errors.push(path + ': expected ' + schema.type + ', got ' + typeOf(v)); return; }
  if ('const' in schema && v !== schema.const) { errors.push(path + ': must equal ' + JSON.stringify(schema.const)); return; }
  if (schema.enum && !schema.enum.includes(v)) { errors.push(path + ': not an allowed value'); return; }
  if (typeof v === 'number') {
    if (!isFinite(v)) errors.push(path + ': must be finite');
    if (schema.minimum !== undefined && v < schema.minimum) errors.push(path + ': below minimum ' + schema.minimum);
    if (schema.maximum !== undefined && v > schema.maximum) errors.push(path + ': above maximum ' + schema.maximum);
  }
  if (typeof v === 'string') {
    if (!('const' in schema) && !schema.enum && !schema.pattern) errors.push(path + ': free text is not allowed');
    if (schema.maxLength !== undefined && v.length > schema.maxLength) errors.push(path + ': longer than ' + schema.maxLength);
    if (schema.pattern && !new RegExp(schema.pattern).test(v)) errors.push(path + ': does not match ' + schema.pattern);
  }
  if (Array.isArray(v)) {
    if (schema.maxItems !== undefined && v.length > schema.maxItems) errors.push(path + ': more than ' + schema.maxItems + ' items');
    if (schema.items) v.forEach((x, i) => walk(schema.items, x, path + '[' + i + ']', errors));
  }
  if (typeOf(v) === 'object') {
    const props = schema.properties || {};
    for (const r of schema.required || []) if (!(r in v)) errors.push(path + ': missing ' + r);
    for (const k of Object.keys(v)) {
      if (props[k]) walk(props[k], v[k], path + '.' + k, errors);
      else if (schema.additionalProperties === false) errors.push(path + ': unknown field ' + JSON.stringify(k).slice(0, 60));
      else if (schema.additionalProperties && typeof schema.additionalProperties === 'object') walk(schema.additionalProperties, v[k], path + '.' + k, errors);
    }
  }
}

/** validate(schema, data) -> { ok, errors[] } */
export function validate(schema, data) {
  const errors = [];
  walk(schema, data, '$', errors);
  return { ok: errors.length === 0, errors };
}

/** Lists string schemas that would accept free text (should be empty for the profile schema). */
export function freeStringSchemas(schema, path = '$', out = []) {
  if (!schema || typeof schema !== 'object') return out;
  const types = Array.isArray(schema.type) ? schema.type : [schema.type];
  if (types.includes('string') && !('const' in schema) && !schema.enum && !schema.pattern) out.push(path);
  for (const [k, s] of Object.entries(schema.properties || {})) freeStringSchemas(s, path + '.' + k, out);
  if (schema.items) freeStringSchemas(schema.items, path + '[]', out);
  if (schema.additionalProperties && typeof schema.additionalProperties === 'object') freeStringSchemas(schema.additionalProperties, path + '.*', out);
  return out;
}

export default { validate, freeStringSchemas };
