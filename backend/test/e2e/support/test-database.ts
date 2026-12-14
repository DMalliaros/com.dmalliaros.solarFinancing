import {
  PostgreSqlContainer,
  type StartedPostgreSqlContainer,
} from '@testcontainers/postgresql';

export const POSTGRES_IMAGE = 'postgres:18-alpine';

/**
 * Starts a throwaway PostgreSQL instance for one e2e test file. Docker must be
 * running; failing loudly is intentional so a missing daemon never looks green.
 */
export async function startTestDatabase(): Promise<StartedPostgreSqlContainer> {
  try {
    return await new PostgreSqlContainer(POSTGRES_IMAGE).start();
  } catch (error) {
    throw new Error(
      'Could not start the PostgreSQL test container. Docker must be running for e2e tests; start Docker Desktop and run `yarn test:e2e` again.',
      { cause: error },
    );
  }
}
