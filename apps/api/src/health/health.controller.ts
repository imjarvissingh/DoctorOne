import { Controller, Get } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { Database } from '../db/database';

@Controller('health')
@SkipThrottle()
export class HealthController {
  constructor(private readonly db: Database) {}

  @Get()
  async check() {
    await this.db.tx((db) => db.query('select 1'));
    return { status: 'ok' };
  }
}
