import {
  INestApplication,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { CONFIGURATION, type Configuration } from './config/configuration.js';
import { CORRELATION_ID_HEADER } from './shared/correlation/correlation.contract.js';
import { createCorrelationMiddleware } from './shared/correlation/correlation.middleware.js';
import { AppLogger } from './shared/logging/app-logger.js';

export function configureApp(app: INestApplication): void {
  const config = app.get<Configuration>(CONFIGURATION);
  const logger = app.get(AppLogger);

  // First middleware: the ID must be set before CORS, the body parser, module
  // middleware, and the router, so every response carries the header.
  app.use(
    createCorrelationMiddleware((message, fields) =>
      logger.warn(message, fields),
    ),
  );

  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );

  if (config.app.corsOrigins.length > 0) {
    app.enableCors({
      origin: config.app.corsOrigins,
      exposedHeaders: [CORRELATION_ID_HEADER],
    });
  }
}
