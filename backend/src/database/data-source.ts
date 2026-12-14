import 'reflect-metadata';
import type { DataSourceOptions } from 'typeorm';
import { UserEntity } from '../users/repository/user.entity.js';
import { migrations } from './migrations/index.js';

export function createDataSourceOptions(
  connectionString: string,
): DataSourceOptions {
  return {
    type: 'postgres',
    url: connectionString,
    entities: [UserEntity],
    migrations,
    synchronize: false,
    logging: false,
  };
}
