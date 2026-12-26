import { randomUUID } from 'node:crypto';
import { Body, Controller, Headers, HttpCode, Inject, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  IdempotencyKeySchema,
  ListingReportSchema,
  type ListingReport,
} from '@doctorone/contracts';
import { ApiException } from '../common/errors';
import { Zod, ZodDoc } from '../common/validation';
import { CONFIG, type Config } from '../config';
import { Database } from '../db/database';

@Controller('listing-reports')
export class ReportsController {
  constructor(
    private readonly db: Database,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  @Post()
  @HttpCode(202)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ZodDoc(ListingReportSchema)
  async create(
    @Body(new Zod(ListingReportSchema)) report: ListingReport,
    @Headers('idempotency-key') key: string | undefined,
  ) {
    const parsed = IdempotencyKeySchema.safeParse(key);
    if (!parsed.success) throw new ApiException('VALIDATION_FAILED');
    try {
      await this.db.tx(
        (db) =>
          db.query(
            `insert into moderation.listing_report (id, site_id, reason, idempotency_key)
             values ($1, $2, $3, $4)`,
            [randomUUID(), report.siteId, report.reason, parsed.data],
          ),
        { showUnverified: this.config.showUnverifiedSources },
      );
    } catch (error) {
      const code = (error as { code?: string }).code;
      // Same key again: the first report already counts.
      if (code === '23505') return { status: 'received' };
      // The listing is not visible to guests.
      if (code === '42501' || code === '23503') throw new ApiException('NOT_FOUND');
      throw error;
    }
    return { status: 'received' };
  }
}
