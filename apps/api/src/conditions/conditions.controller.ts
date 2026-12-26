import { Controller, Get, Param, Query } from '@nestjs/common';
import { LOCALES } from '@doctorone/contracts';
import { z } from 'zod';
import { ApiException } from '../common/errors';
import { Zod } from '../common/validation';
import { Database } from '../db/database';

const Locale = new Zod(z.enum(LOCALES));
const Slug = new Zod(z.string().regex(/^[a-z][a-z0-9-]{1,79}$/));

/** Only pages with a licence and a clinical approval are ever returned. */
@Controller('conditions')
export class ConditionsController {
  constructor(private readonly db: Database) {}

  @Get()
  list(@Query('locale', Locale) locale: string) {
    return this.db.tx(
      async (db) =>
        (
          await db.query(
            `select slug, title from knowledge.condition
             where locale = $1 and status = 'published' and not is_synthetic order by title`,
            [locale],
          )
        ).rows,
    );
  }

  @Get(':slug')
  async one(@Param('slug', Slug) slug: string, @Query('locale', Locale) locale: string) {
    const row = await this.db.tx(
      async (db) =>
        (
          await db.query(
            `select slug, title, body, attribution, source_url as "sourceUrl",
                    to_char(source_as_of, 'YYYY-MM-DD') as "sourceAsOf"
             from knowledge.condition
             where slug = $1 and locale = $2 and status = 'published' and not is_synthetic`,
            [slug, locale],
          )
        ).rows[0],
    );
    if (!row) throw new ApiException('NOT_FOUND');
    return row;
  }
}
