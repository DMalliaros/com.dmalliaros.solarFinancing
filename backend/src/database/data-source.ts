import 'reflect-metadata';
import type { DataSourceOptions } from 'typeorm';
import { QuoteEntity } from '../quotes/repository/quote.entity.js';
import { UserEntity } from '../users/repository/user.entity.js';
import { migrations } from './migrations/index.js';

export function createDataSourceOptions(
  connectionString: string,
): DataSourceOptions {
  return {
    type: 'postgres',
    url: connectionString,
    entities: [UserEntity, QuoteEntity],
    migrations,
    synchronize: false,
    logging: false,
  };
}
