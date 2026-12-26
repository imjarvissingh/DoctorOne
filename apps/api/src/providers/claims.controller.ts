import { randomUUID } from 'node:crypto';
import { Body, Controller, Get, HttpCode, Param, Patch, Post, UseGuards } from '@nestjs/common';
import {
  ClaimRequestSchema,
  DOCUMENT_MAX_BYTES,
  DocumentUploadSchema,
  ListingDetailsSchema,
} from '@doctorone/contracts';
import { z } from 'zod';
import { AuthGuard, CurrentActor, Roles, type SignedIn } from '../common/auth';
import { ApiException } from '../common/errors';
import { Uuid, Zod, ZodDoc } from '../common/validation';
import { Database } from '../db/database';
import { ClaimsService, type ClaimInput } from './claims.service';

const MAGIC: Record<string, number[]> = {
  'application/pdf': [0x25, 0x50, 0x44, 0x46],
  'image/png': [0x89, 0x50, 0x4e, 0x47],
  'image/jpeg': [0xff, 0xd8, 0xff],
};
const ProfileEdit = ListingDetailsSchema.extend({ siteId: z.uuid() });
const MAX_DOCUMENTS = 5;

@Controller()
@UseGuards(AuthGuard)
@Roles('doctor', 'hospital')
export class ClaimsController {
  constructor(
    private readonly claims: ClaimsService,
    private readonly db: Database,
  ) {}

  @Get('provider-claims')
  mine(@CurrentActor() actor: SignedIn) {
    return this.claims.mine(actor);
  }

  @Post('provider-claims')
  @ZodDoc(ClaimRequestSchema)
  submit(@CurrentActor() actor: SignedIn, @Body(new Zod(ClaimRequestSchema)) body: ClaimInput) {
    return this.claims.submit(actor, body);
  }

  @Patch('provider-profiles/:id')
  @HttpCode(202)
  @ZodDoc(ProfileEdit)
  edit(
    @CurrentActor() actor: SignedIn,
    @Param('id', Uuid) providerId: string,
    @Body(new Zod(ProfileEdit)) body: z.output<typeof ProfileEdit>,
  ) {
    return this.claims.submit(actor, { ...body, kind: 'edit', providerId });
  }

  @Post('provider-claims/:id/documents')
  @ZodDoc(DocumentUploadSchema)
  async upload(
    @CurrentActor() actor: SignedIn,
    @Param('id', Uuid) claimId: string,
    @Body(new Zod(DocumentUploadSchema)) body: z.output<typeof DocumentUploadSchema>,
  ) {
    const content = Buffer.from(body.contentBase64, 'base64');
    if (content.length === 0 || content.length > DOCUMENT_MAX_BYTES) {
      throw new ApiException('PAYLOAD_TOO_LARGE');
    }
    if (!MAGIC[body.mediaType]?.every((byte, i) => content[i] === byte)) {
      throw new ApiException('VALIDATION_FAILED');
    }
    const id = randomUUID();
    await this.db.tx(
      async (db) => {
        // One upload at a time per request, so the limit below holds.
        await db.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [claimId]);
        const claim = await db.query(
          `select (select count(*)::int from verification.document d where d.claim_id = c.id) as n
           from verification.claim c
           where c.id = $1 and c.account_id = $2 and c.status = 'pending'`,
          [claimId, actor.accountId],
        );
        if (!claim.rows[0]) throw new ApiException('NOT_FOUND');
        if (claim.rows[0].n >= MAX_DOCUMENTS) throw new ApiException('CONFLICT');
        await db.query(
          `insert into verification.document (id, claim_id, media_type, size_bytes, content)
           values ($1, $2, $3, $4, $5)`,
          [id, claimId, body.mediaType, content.length, content],
        );
      },
      { actor },
    );
    return { id };
  }
}
