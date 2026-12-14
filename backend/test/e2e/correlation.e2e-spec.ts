import type { StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { bearer, loginAs, seedUser } from './support/auth.js';
import { createTestApp, type TestApp } from './support/create-test-app.js';
import { applyMigrations } from './support/migrations.js';
import { startTestDatabase } from './support/test-database.js';

const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const VALID_ID = '3f0f4c2a-7b1d-4f3e-9a8b-1c2d3e4f5a6b';
const CORS_ORIGIN = 'http://localhost:4001';

let container: StartedPostgreSqlContainer;
let databaseUrl: string;

beforeAll(async () => {
  container = await startTestDatabase();
  databaseUrl = container.getConnectionUri();
  await applyMigrations(databaseUrl);
});

afterAll(async () => {
  await container.stop();
});

describe('Correlation ID (e2e)', () => {
  let testApp: TestApp | undefined;
  let app: INestApplication<App>;

  beforeEach(async () => {
    testApp = await createTestApp({ databaseUrl });
    app = testApp.app;
  });

  afterEach(async () => {
    await testApp?.close();
    testApp = undefined;
  });

  it('generates and echoes an ID when the client sends none', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(200);

    expect(response.headers['x-correlation-id']).toMatch(UUID_V4);
  });

  it('echoes a valid client-supplied ID unchanged', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/health')
      .set('X-Correlation-ID', VALID_ID)
      .expect(200);

    expect(response.headers['x-correlation-id']).toBe(VALID_ID);
  });

  it('replaces an invalid client-supplied ID with a new valid one', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/health')
      .set('X-Correlation-ID', 'not-a-uuid')
      .expect(200);

    expect(response.headers['x-correlation-id']).toMatch(UUID_V4);
    expect(response.headers['x-correlation-id']).not.toBe('not-a-uuid');
  });

  it('echoes the ID on a validation failure', async () => {
    const user = await seedUser(app);
    const token = await loginAs(app, user.username, user.password);
    const response = await request(app.getHttpServer())
      .post('/api/v1/test-support')
      .set('Authorization', bearer(token))
      .send({ text: '' })
      .expect(400);

    expect(response.headers['x-correlation-id']).toMatch(UUID_V4);
  });

  it('echoes the ID on an unauthenticated 401', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/test-support')
      .expect(401);

    expect(response.headers['x-correlation-id']).toMatch(UUID_V4);
  });
});

describe('Correlation ID CORS exposure (e2e)', () => {
  let testApp: TestApp | undefined;
  let app: INestApplication<App>;

  beforeEach(async () => {
    testApp = await createTestApp({ databaseUrl, corsOrigin: CORS_ORIGIN });
    app = testApp.app;
  });

  afterEach(async () => {
    await testApp?.close();
    testApp = undefined;
  });

  it('exposes the response header to allowed browser origins', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/health')
      .set('Origin', CORS_ORIGIN)
      .expect(200);

    const exposed = String(
      response.headers['access-control-expose-headers'] ?? '',
    ).toLowerCase();

    expect(exposed).toContain('x-correlation-id');
  });
});
