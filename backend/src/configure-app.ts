import { ValidationPipe } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import compression = require('compression');
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { corsOrigin } from './config/env';

/** Shared by the real server and the end-to-end tests. */
export function configureApp(app: NestExpressApplication) {
  // Behind a proxy (Render, Nginx) this lets rate limits see the real visitor.
  if (process.env.TRUST_PROXY) {
    app.set('trust proxy', Number(process.env.TRUST_PROXY) || 1);
  }
  app.use(helmet());
  app.use(compression());
  app.enableCors({ origin: corsOrigin, credentials: true });
  app.useGlobalFilters(new AllExceptionsFilter(app.get(HttpAdapterHost)));
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );
  return app;
}
