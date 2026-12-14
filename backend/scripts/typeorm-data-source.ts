import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { readDatabaseUrl } from '../src/config/env.js';
import { createDataSourceOptions } from '../src/database/data-source.js';

try {
  // TypeORM's CLI does not load .env files itself.
  process.loadEnvFile();
} catch {
  // .env is optional when DATABASE_URL is already set.
}

export default new DataSource(
  createDataSourceOptions(readDatabaseUrl(process.env)),
);
