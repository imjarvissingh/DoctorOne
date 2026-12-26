import 'reflect-metadata';
import { Module, type DynamicModule } from '@nestjs/common';
import { APP_GUARD, NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { json } from 'express';
import { AccountController } from './accounts/account.controller';
import { AuthController } from './accounts/auth.controller';
import { EmailCodes } from './accounts/email-codes';
import { SignInController } from './accounts/sign-in.controller';
import { AdminController } from './admin/admin.controller';
import { AuthGuard } from './common/auth';
import { ErrorFilter } from './common/errors';
import { requestContext } from './common/http';
import { ConditionsController } from './conditions/conditions.controller';
import { CONFIG, type Config } from './config';
import { Database } from './db/database';
import { DirectoryController } from './directory/directory.controller';
import { DirectoryService } from './directory/directory.service';
import { HealthController } from './health/health.controller';
import { HistoryController } from './history/history.controller';
import { ClaimsController } from './providers/claims.controller';
import { ClaimsService } from './providers/claims.service';
import { createMailer, MAILER, type Mailer } from './mail/mailer';
import { ReportsController } from './reports/reports.controller';
import { SymptomsController } from './symptoms/symptoms.controller';

@Module({})
export class AppModule {
  static register(config: Config, mailer = createMailer(config.mail)): DynamicModule {
    return {
      module: AppModule,
      imports: [
        ThrottlerModule.forRoot({
          throttlers: [{ ttl: 60_000, limit: 120 }],
          skipIf: () => !config.rateLimit,
        }),
      ],
      controllers: [
        HealthController,
        DirectoryController,
        ReportsController,
        SymptomsController,
        ConditionsController,
        AuthController,
        SignInController,
        AccountController,
        HistoryController,
        ClaimsController,
        AdminController,
      ],
      providers: [
        { provide: CONFIG, useValue: config },
        { provide: MAILER, useValue: mailer },
        EmailCodes,
        { provide: APP_GUARD, useClass: ThrottlerGuard },
        Database,
        DirectoryService,
        ClaimsService,
        AuthGuard,
      ],
    };
  }
}

export async function createApp(
  config: Config,
  log: (line: string) => void = (line) => console.log(line),
  mailer?: Mailer,
): Promise<NestExpressApplication> {
  const root = AppModule.register(config, mailer);
  const app = await NestFactory.create<NestExpressApplication>(root, {
    bodyParser: false,
    logger: ['error', 'warn'],
    abortOnError: false,
  });
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxyHops);
  app.use(requestContext(log));
  // Only credential uploads may be large.
  app.use(/^\/v1\/provider-claims\/[^/]+\/documents$/, json({ limit: '1500kb' }));
  app.use(json({ limit: '16kb' }));
  app.setGlobalPrefix('v1');
  app.useGlobalFilters(new ErrorFilter());
  const openapi = new DocumentBuilder()
    .setTitle('DoctorOne API')
    .setVersion('0.1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('v1/docs', app, () => SwaggerModule.createDocument(app, openapi), {
    ui: false,
    raw: ['json'],
    jsonDocumentUrl: 'v1/openapi.json',
  });
  app.enableShutdownHooks();
  return app;
}
