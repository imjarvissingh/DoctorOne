import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common';
import type { Role } from '@doctorone/contracts';
import { Pool, type PoolClient } from 'pg';
import { CONFIG, type Config } from '../config';

export interface Actor {
  accountId: string;
  role: Role;
  /** This session passed the second sign-in step. */
  secondFactor?: boolean;
}

export interface TxOptions {
  actor?: Actor;
  showUnverified?: boolean;
  isolation?: 'repeatable read';
}

/**
 * Every query runs inside a transaction on one pooled connection, with the verified actor bound
 * transaction-locally, so nothing leaks to the next user of the connection.
 */
@Injectable()
export class Database implements OnModuleDestroy {
  private readonly pool: Pool;

  constructor(@Inject(CONFIG) private readonly config: Config) {
    this.pool = new Pool({
      connectionString: config.databaseUrl,
      max: 10,
      connectionTimeoutMillis: 5_000,
    });
    this.pool.on('error', () => console.error('idle database connection failed'));
  }

  async tx<T>(work: (db: PoolClient) => Promise<T>, options: TxOptions = {}): Promise<T> {
    const client = await this.pool.connect();
    let broken = false;
    try {
      await client.query(options.isolation ? 'begin isolation level repeatable read' : 'begin');
      await client.query(
        `select set_config('app.actor_id', $1, true),
                set_config('app.allow_synthetic', $2, true),
                set_config('app.show_unverified', $3, true),
                set_config('app.second_factor', $4, true),
                set_config('statement_timeout', '10s', true)`,
        [
          options.actor?.accountId ?? '',
          this.config.allowSynthetic ? 'on' : 'off',
          options.showUnverified ? 'on' : 'off',
          options.actor?.secondFactor ? 'on' : 'off',
        ],
      );
      const result = await work(client);
      await client.query('commit');
      return result;
    } catch (error) {
      await client.query('rollback').catch(() => {
        broken = true;
      });
      throw error;
    } finally {
      client.release(broken);
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }
}
