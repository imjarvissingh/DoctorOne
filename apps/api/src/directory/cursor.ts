import { createHash } from 'node:crypto';
import type { ProviderSearch } from '@doctorone/contracts';
import { z } from 'zod';
import { ApiException } from '../common/errors';

const Key = z.tuple([
  z.number().int().min(0).max(1),
  z.string().regex(/^-?\d(\.\d+)?$/),
  z.number().int().min(0).max(4),
  z.string().regex(/^-?\d{1,18}$/),
  z.uuid(),
  z.uuid(),
]);
export type SortKey = z.infer<typeof Key>;

const Cursor = z.object({ v: z.string(), f: z.string(), k: Key });

export function filterHash(search: ProviderSearch): string {
  const { cursor: _cursor, limit: _limit, ...filters } = search;
  const sorted = JSON.stringify(filters, Object.keys(flatten(filters)).sort());
  return createHash('sha256').update(sorted).digest('base64url').slice(0, 22);
}

function flatten(value: object): Record<string, unknown> {
  return Object.entries(value).reduce<Record<string, unknown>>(
    (all, [k, v]) =>
      v && typeof v === 'object' ? { ...all, [k]: v, ...flatten(v) } : { ...all, [k]: v },
    {},
  );
}

export function encodeCursor(version: string, search: ProviderSearch, key: SortKey): string {
  return Buffer.from(JSON.stringify({ v: version, f: filterHash(search), k: key })).toString(
    'base64url',
  );
}

/** A cursor only continues the same filters over an unchanged directory. */
export function decodeCursor(cursor: string, version: string, search: ProviderSearch): SortKey {
  let parsed: z.infer<typeof Cursor>;
  try {
    parsed = Cursor.parse(JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')));
  } catch {
    throw new ApiException('VALIDATION_FAILED');
  }
  if (parsed.f !== filterHash(search)) throw new ApiException('VALIDATION_FAILED');
  if (parsed.v !== version) throw new ApiException('CURSOR_STALE');
  return parsed.k;
}
