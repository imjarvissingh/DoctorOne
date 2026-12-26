import { Inject, Injectable } from '@nestjs/common';
import type {
  Facets,
  ProviderProfile,
  ProviderSearch,
  ProviderType,
  SearchResponse,
  Site,
} from '@doctorone/contracts';
import { ApiException } from '../common/errors';
import { CONFIG, type Config } from '../config';
import { Database } from '../db/database';
import { decodeCursor, encodeCursor, type SortKey } from './cursor';

interface Row {
  provider_id: string;
  type: ProviderType;
  p_name_en: string;
  p_name_hi: string;
  languages: string[];
  synthetic: boolean;
  site_id: string;
  name_en: string;
  name_hi: string;
  address_en: string;
  address_hi: string;
  city_code: string;
  city_en: string;
  city_hi: string;
  government: boolean;
  phone: string | null;
  verification_state: string;
  last_verified_at: Date | null;
  source_name: string | null;
  source_as_of: string | null;
  specialties: Site['specialties'];
  treatments: Site['treatments'];
}

const COLUMNS = `
  p.id as provider_id, p.type, p.name_en as p_name_en, p.name_hi as p_name_hi, p.languages,
  (p.is_synthetic or s.is_synthetic) as synthetic,
  s.id as site_id, s.name_en, s.name_hi, s.address_en, s.address_hi, s.city_code, s.city_en,
  s.city_hi, s.government, s.phone, s.verification_state, s.last_verified_at, s.source_name,
  to_char(s.source_as_of, 'YYYY-MM-DD') as source_as_of,
  coalesce((select json_agg(json_build_object('code', c.code, 'name',
      json_build_object('en', c.name_en, 'hi', c.name_hi)) order by c.code)
    from directory.service v join directory.specialty c on c.code = v.specialty_code
    where v.site_id = s.id and v.valid_from <= current_date
      and (v.valid_to is null or v.valid_to > current_date)), '[]') as specialties,
  coalesce((select json_agg(json_build_object('code', t.code, 'name',
      json_build_object('en', t.name_en, 'hi', t.name_hi)) order by t.code)
    from directory.site_treatment st join directory.treatment t on t.code = st.treatment_code
    where st.site_id = s.id), '[]') as treatments`;

/** $1 allows sample data, $2 allows unverified open-directory records. */
const ELIGIBLE = `
  s.active
  and (s.verification_state = 'verified'
       or ($2 and s.verification_state = 'self_reported' and s.source_name is not null))
  and ($1 or not (s.is_synthetic or p.is_synthetic))`;

function toSite(row: Row): Site {
  const unverified = row.verification_state !== 'verified';
  return {
    siteId: row.site_id,
    name: { en: row.name_en, hi: row.name_hi },
    address: { en: row.address_en, hi: row.address_hi },
    city: { code: row.city_code, name: { en: row.city_en, hi: row.city_hi } },
    government: row.government,
    phone: row.phone,
    specialties: row.specialties,
    treatments: row.treatments,
    verification: unverified ? 'unverified' : 'verified',
    lastVerifiedAt: unverified ? null : (row.last_verified_at?.toISOString() ?? null),
    source:
      unverified && row.source_name && row.source_as_of
        ? { name: row.source_name, asOf: row.source_as_of }
        : null,
    availability: 'not_confirmed',
  };
}

const summary = (row: Row) => ({
  providerId: row.provider_id,
  type: row.type,
  name: { en: row.p_name_en, hi: row.p_name_hi },
  languages: row.languages,
  synthetic: row.synthetic,
});

@Injectable()
export class DirectoryService {
  constructor(
    private readonly db: Database,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  async search(search: ProviderSearch): Promise<SearchResponse> {
    const unverified = Boolean(search.includeUnverified) && this.config.showUnverifiedSources;
    return this.db.tx(
      async (db) => {
        const meta = await db.query('select version from directory.meta');
        const version = String(meta.rows[0].version);
        const after = search.cursor ? decodeCursor(search.cursor, version, search) : undefined;

        const params: unknown[] = [this.config.allowSynthetic, unverified];
        const bind = (value: unknown) => `$${params.push(value)}`;
        const where = [ELIGIBLE];
        let relevance = '0::numeric';
        let bucket = '0';

        if (search.query) {
          const q = bind(search.query);
          const like = bind(`%${search.query.replace(/[\\%_]/g, '\\$&')}%`);
          const similarity = `greatest(word_similarity(${q}, p.name_en), word_similarity(${q}, p.name_hi))`;
          relevance = `-round(${similarity}::numeric, 2)`;
          where.push(
            `(${similarity} >= 0.6 or p.name_en ilike ${like} or p.name_hi ilike ${like})`,
          );
        }
        if (search.location) {
          const { lat, lng, radiusKm } = search.location;
          const point = `st_setsrid(st_makepoint(${bind(lng)}, ${bind(lat)}), 4326)::geography`;
          where.push(`st_dwithin(s.location, ${point}, ${bind(radiusKm * 1000)})`);
          const distance = `st_distance(s.location, ${point})`;
          bucket = `case when ${distance} < 2000 then 0 when ${distance} < 5000 then 1
            when ${distance} < 10000 then 2 when ${distance} < 25000 then 3 else 4 end`;
        }
        if (search.city) where.push(`s.city_code = ${bind(search.city)}`);
        if (search.language) where.push(`${bind(search.language)} = any(p.languages)`);
        if (search.facilityType) where.push(`p.type = ${bind(search.facilityType)}`);
        if (search.governmentOnly) where.push('s.government');
        if (search.specialty) {
          where.push(`exists (select 1 from directory.service v where v.site_id = s.id
            and v.specialty_code = ${bind(search.specialty)} and v.valid_from <= current_date
            and (v.valid_to is null or v.valid_to > current_date))`);
        }
        if (search.treatment) {
          where.push(`exists (select 1 from directory.site_treatment st where st.site_id = s.id
            and st.treatment_code = ${bind(search.treatment)})`);
        }

        // Verified first, then relevance, distance, how recently checked, provider, site.
        const sql = `
          select * from (
            select ${COLUMNS},
              (s.verification_state <> 'verified')::int as k_unverified,
              ${relevance} as k_relevance,
              ${bucket} as k_distance,
              coalesce(-(extract(epoch from s.last_verified_at) * 1000000)::bigint, 0) as k_recency
            from directory.site s join directory.provider p on p.id = s.provider_id
            where ${where.join(' and ')}
          ) r
          ${
            after
              ? `where (k_unverified, k_relevance, k_distance, k_recency, provider_id, site_id) >
                 (${bind(after[0])}::int, ${bind(after[1])}::numeric, ${bind(after[2])}::int,
                  ${bind(after[3])}::bigint, ${bind(after[4])}::uuid, ${bind(after[5])}::uuid)`
              : ''
          }
          order by k_unverified, k_relevance, k_distance, k_recency, provider_id, site_id
          limit ${bind(search.limit + 1)}`;
        const rows = (await db.query(sql, params)).rows as (Row & {
          k_unverified: number;
          k_relevance: string;
          k_distance: number;
          k_recency: string;
        })[];
        const page = rows.slice(0, search.limit);
        const last = page.at(-1);
        const nextCursor =
          rows.length > search.limit && last
            ? encodeCursor(version, search, [
                last.k_unverified,
                String(last.k_relevance),
                last.k_distance,
                String(last.k_recency),
                last.provider_id,
                last.site_id,
              ] satisfies SortKey)
            : null;
        return { items: page.map((row) => ({ ...summary(row), site: toSite(row) })), nextCursor };
      },
      { isolation: 'repeatable read', showUnverified: unverified },
    );
  }

  async profile(providerId: string, includeUnverified: boolean): Promise<ProviderProfile> {
    const unverified = includeUnverified && this.config.showUnverifiedSources;
    const rows = await this.db.tx(
      async (db) =>
        (
          await db.query(
            `select ${COLUMNS}
             from directory.site s join directory.provider p on p.id = s.provider_id
             where p.id = $3 and ${ELIGIBLE} order by s.id`,
            [this.config.allowSynthetic, unverified, providerId],
          )
        ).rows as Row[],
      { showUnverified: unverified },
    );
    const [first] = rows;
    if (!first) throw new ApiException('NOT_FOUND');
    return { ...summary(first), sites: rows.map(toSite) };
  }

  async facets(): Promise<Facets> {
    return this.db.tx(
      async (db) => {
        const cities = await db.query(
          `select distinct s.city_code as code, s.city_en as en, s.city_hi as hi
         from directory.site s join directory.provider p on p.id = s.provider_id
         where ${ELIGIBLE} order by en`,
          [this.config.allowSynthetic, this.config.showUnverifiedSources],
        );
        const list = async (table: 'specialty' | 'treatment') =>
          (
            await db.query(`select code, name_en as en, name_hi as hi from directory.${table}
                          order by name_en`)
          ).rows;
        const named = (rows: { code: string; en: string; hi: string }[]) => {
          const seen = new Map(
            rows.map((r) => [r.code, { code: r.code, name: { en: r.en, hi: r.hi } }]),
          );
          return [...seen.values()];
        };
        return {
          cities: named(cities.rows),
          specialties: named(await list('specialty')),
          treatments: named(await list('treatment')),
        };
      },
      { showUnverified: this.config.showUnverifiedSources },
    );
  }
}
