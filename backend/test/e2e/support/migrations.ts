import { DataSource } from 'typeorm';
import { createDataSourceOptions } from '../../../src/database/data-source.js';

/**
 * Runs the TypeORM migration history against a fresh test database. Each test
 * file gets its own container, so there is no shared state to preserve.
 */
export async function applyMigrations(databaseUrl: string): Promise<void> {
  const dataSource = new DataSource(createDataSourceOptions(databaseUrl));

  await dataSource.initialize();
  try {
    await dataSource.runMigrations();
  } finally {
    await dataSource.destroy();
  }
}
