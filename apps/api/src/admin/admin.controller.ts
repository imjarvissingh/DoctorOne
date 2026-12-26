import { Body, Controller, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { DecisionSchema, ReportDecisionSchema, SiteStateSchema } from '@doctorone/contracts';
import type { z } from 'zod';
import { AuthGuard, CurrentActor, Roles, type SignedIn } from '../common/auth';
import { ApiException } from '../common/errors';
import { Uuid, Zod, ZodDoc } from '../common/validation';
import { Database } from '../db/database';
import { listClaims } from '../providers/claims.service';

/** Reviewer only. The database re-checks the reviewer on every statement. */
@Controller('admin')
@UseGuards(AuthGuard)
@Roles('reviewer')
export class AdminController {
  constructor(private readonly db: Database) {}

  private async decide(actor: SignedIn, sql: string, params: unknown[]) {
    const done = await this.db.tx(async (db) => (await db.query(sql, params)).rows[0].ok, {
      actor,
    });
    if (!done) throw new ApiException('NOT_FOUND');
  }

  @Get('verifications')
  queue(@CurrentActor() actor: SignedIn) {
    return this.db.tx((db) => listClaims(db, `c.status = 'pending'`, []), { actor });
  }

  @Post('verifications/:id/decision')
  @HttpCode(204)
  @ZodDoc(DecisionSchema)
  async decision(
    @CurrentActor() actor: SignedIn,
    @Param('id', Uuid) id: string,
    @Body(new Zod(DecisionSchema)) body: z.output<typeof DecisionSchema>,
  ) {
    await this.decide(actor, 'select verification.decide_claim($1, $2) as ok', [id, body.approve]);
  }

  @Post('verifications/:id/documents/:docId/download')
  @HttpCode(200)
  async download(
    @CurrentActor() actor: SignedIn,
    @Param('id', Uuid) claimId: string,
    @Param('docId', Uuid) documentId: string,
  ) {
    const row = await this.db.tx(
      async (db) => {
        const result = await db.query(
          `select media_type, content from verification.document where id = $1 and claim_id = $2`,
          [documentId, claimId],
        );
        if (result.rows[0]) {
          await db.query(
            `insert into identity.audit_event (actor_id, action, target_id)
             values ($1, 'document.download', $2)`,
            [actor.accountId, documentId],
          );
        }
        return result.rows[0];
      },
      { actor },
    );
    if (!row) throw new ApiException('NOT_FOUND');
    return { mediaType: row.media_type, contentBase64: (row.content as Buffer).toString('base64') };
  }

  /** Imported condition text awaiting clinical review. Publishing is a separate, recorded step. */
  @Get('conditions')
  drafts(@CurrentActor() actor: SignedIn) {
    return this.db.tx(
      async (db) =>
        (
          await db.query(
            `select slug, locale, title, body, attribution from knowledge.condition
             where status = 'draft' order by title limit 100`,
          )
        ).rows,
      { actor },
    );
  }

  @Get('reports')
  reports(@CurrentActor() actor: SignedIn) {
    return this.db.tx(
      async (db) => {
        const result = await db.query(
          `select r.id, r.site_id, s.name_en, r.reason, r.created_at
           from moderation.listing_report r join directory.site s on s.id = r.site_id
           where r.status = 'pending' order by r.created_at limit 100`,
        );
        return result.rows.map((r) => ({
          id: r.id,
          siteId: r.site_id,
          siteName: r.name_en,
          reason: r.reason,
          createdAt: r.created_at.toISOString(),
        }));
      },
      { actor, showUnverified: true },
    );
  }

  @Post('reports/:id/decision')
  @HttpCode(204)
  @ZodDoc(ReportDecisionSchema)
  async reportDecision(
    @CurrentActor() actor: SignedIn,
    @Param('id', Uuid) id: string,
    @Body(new Zod(ReportDecisionSchema)) body: z.output<typeof ReportDecisionSchema>,
  ) {
    await this.decide(actor, 'select moderation.decide_report($1, $2) as ok', [id, body.status]);
  }

  @Post('sites/:siteId/state')
  @HttpCode(204)
  @ZodDoc(SiteStateSchema)
  async siteState(
    @CurrentActor() actor: SignedIn,
    @Param('siteId', Uuid) siteId: string,
    @Body(new Zod(SiteStateSchema)) body: z.output<typeof SiteStateSchema>,
  ) {
    await this.decide(actor, 'select verification.set_site_state($1, $2) as ok', [
      siteId,
      body.state,
    ]);
  }
}
