import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';
import { CONFIGURATION, type Configuration } from './config/configuration.js';
import { RoutingURL } from './shared/routing-url.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  app.useLogger(app.get(Logger));
  configureApp(app);

  const config = app.get<Configuration>(CONFIGURATION);

  if (config.app.swaggerEnabled) {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle('Scaffolding API')
        .setDescription('Authentication, users, quotes, and health endpoints')
        .setVersion('1.0')
        .addBearerAuth()
        .build(),
    );

    SwaggerModule.setup(RoutingURL.swagger.root, app, document);
  }

  await app.listen(config.app.port);
}
await bootstrap();
