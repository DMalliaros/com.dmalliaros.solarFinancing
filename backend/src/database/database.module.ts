import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CONFIGURATION, type Configuration } from '../config/configuration.js';
import { createDataSourceOptions } from './data-source.js';

@Global()
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [CONFIGURATION],
      useFactory: (config: Configuration) => ({
        ...createDataSourceOptions(config.database.url),
        // Fail fast instead of retrying for 30 seconds when Postgres is down.
        retryAttempts: 1,
        retryDelay: 0,
      }),
    }),
  ],
  exports: [TypeOrmModule],
})
export class DatabaseModule {}
