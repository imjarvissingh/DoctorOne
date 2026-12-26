import { parseArgs } from 'node:util';

export function args(options, required = []) {
  const { values } = parseArgs({ options });
  const missing = required.filter((name) => !values[name]);
  if (missing.length) throw new Error(`Missing: ${missing.map((n) => `--${n}`).join(', ')}`);
  return values;
}

export function isDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
}
