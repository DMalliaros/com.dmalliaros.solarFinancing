import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './auth/auth.module.js';
import { ConfigurationModule } from './config/configuration.module.js';
import { DatabaseModule } from './database/database.module.js';
import { HealthModule } from './health/health.module.js';
import { QuotesModule } from './quotes/quotes.module.js';
import { LoggingModule } from './shared/logging/logging.module.js';
import { UsersModule } from './users/users.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ConfigurationModule,
    LoggingModule,
    DatabaseModule,
    HealthModule,
    UsersModule,
    QuotesModule,
    AuthModule,
  ],
})
export class AppModule {}
