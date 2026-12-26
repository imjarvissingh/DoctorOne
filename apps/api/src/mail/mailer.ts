/**
 * Outgoing mail. No provider is built in: production posts to an HTTPS endpoint the owner sets up,
 * and local work writes each message to a folder.
 */
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

export interface Mail {
  to: string;
  subject: string;
  text: string;
}

export interface Mailer {
  send(mail: Mail): Promise<void>;
}

export type MailConfig =
  | { transport: 'sink'; dir: string }
  | { transport: 'http'; url: string; token: string; from: string };

export const MAILER = Symbol('MAILER');

export function createMailer(config: MailConfig): Mailer {
  if (config.transport === 'sink') {
    return {
      async send(mail) {
        await mkdir(config.dir, { recursive: true, mode: 0o700 });
        await writeFile(
          path.join(config.dir, `${Date.now()}-${randomUUID()}.json`),
          JSON.stringify(mail),
          { mode: 0o600 },
        );
      },
    };
  }
  return {
    async send(mail) {
      const response = await fetch(config.url, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${config.token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ from: config.from, ...mail }),
        // The token must not follow a redirect somewhere else.
        redirect: 'error',
        signal: AbortSignal.timeout(5_000),
      });
      if (!response.ok) throw new Error(`mail endpoint answered ${response.status}`);
    },
  };
}
