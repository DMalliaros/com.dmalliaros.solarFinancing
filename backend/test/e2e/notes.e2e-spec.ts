import type { StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';
import { Role } from '../../src/users/domain/role.js';
import { bearer, loginAs, seedUser } from './support/auth.js';
import { createTestApp, type TestApp } from './support/create-test-app.js';
import { applyMigrations } from './support/migrations.js';
import { startTestDatabase } from './support/test-database.js';

describe('Notes API (e2e)', () => {
  let container: StartedPostgreSqlContainer;
  let databaseUrl: string;
  let testApp: TestApp | undefined;
  let app: INestApplication<App>;
  let token: string;

  beforeAll(async () => {
    container = await startTestDatabase();
    databaseUrl = container.getConnectionUri();
    await applyMigrations(databaseUrl);
  });

  afterAll(async () => {
    await container.stop();
  });

  beforeEach(async () => {
    testApp = await createTestApp({ databaseUrl });
    app = testApp.app;
    await app.get(DataSource).query('TRUNCATE notes, users');
    const user = await seedUser(app);
    token = await loginAs(app, user.username, user.password);
  });

  afterEach(async () => {
    await testApp?.close();
    testApp = undefined;
  });

  it('GET /api/v1/health returns ok', () => {
    return request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(200)
      .expect({ status: 'ok' });
  });

  it('GET /api/v1/notes without a token returns 401', () => {
    return request(app.getHttpServer()).get('/api/v1/notes').expect(401);
  });

  it('GET /api/v1/notes returns an empty list initially', () => {
    return request(app.getHttpServer())
      .get('/api/v1/notes')
      .set('Authorization', bearer(token))
      .expect(200)
      .expect([]);
  });

  it('creates a note and lists it', async () => {
    const created = await request(app.getHttpServer())
      .post('/api/v1/notes')
      .set('Authorization', bearer(token))
      .send({ text: 'Buy milk' })
      .expect(201);

    expect(created.body).toMatchObject({ text: 'Buy milk' });
    expect(created.body.id).toEqual(expect.any(String));
    expect(created.body.createdAt).toEqual(expect.any(String));
    expect(created.body).not.toHaveProperty('ownerId');

    const listed = await request(app.getHttpServer())
      .get('/api/v1/notes')
      .set('Authorization', bearer(token))
      .expect(200);

    expect(listed.body).toEqual([created.body]);
  });

  it('lists notes newest first', async () => {
    const first = await request(app.getHttpServer())
      .post('/api/v1/notes')
      .set('Authorization', bearer(token))
      .send({ text: 'first' })
      .expect(201);

    await new Promise((resolve) => setTimeout(resolve, 5));

    const second = await request(app.getHttpServer())
      .post('/api/v1/notes')
      .set('Authorization', bearer(token))
      .send({ text: 'second' })
      .expect(201);

    const listed = await request(app.getHttpServer())
      .get('/api/v1/notes')
      .set('Authorization', bearer(token))
      .expect(200);

    expect(listed.body.map((note: { id: string }) => note.id)).toEqual([
      second.body.id,
      first.body.id,
    ]);
  });

  it('rejects an empty note', () => {
    return request(app.getHttpServer())
      .post('/api/v1/notes')
      .set('Authorization', bearer(token))
      .send({ text: '' })
      .expect(400);
  });

  it('isolates notes per user, including from admins', async () => {
    const server = app.getHttpServer();

    const aliceNote = await request(server)
      .post('/api/v1/notes')
      .set('Authorization', bearer(token))
      .send({ text: 'alice note' })
      .expect(201);

    const bob = await seedUser(app, { username: 'bob' });
    const bobToken = await loginAs(app, bob.username, bob.password);

    await request(server)
      .get('/api/v1/notes')
      .set('Authorization', bearer(bobToken))
      .expect(200)
      .expect([]);

    const bobNote = await request(server)
      .post('/api/v1/notes')
      .set('Authorization', bearer(bobToken))
      .send({ text: 'bob note' })
      .expect(201);

    const aliceList = await request(server)
      .get('/api/v1/notes')
      .set('Authorization', bearer(token))
      .expect(200);
    expect(aliceList.body).toEqual([aliceNote.body]);

    const bobList = await request(server)
      .get('/api/v1/notes')
      .set('Authorization', bearer(bobToken))
      .expect(200);
    expect(bobList.body).toEqual([bobNote.body]);

    const admin = await seedUser(app, {
      username: 'admin',
      role: Role.Admin,
    });
    const adminToken = await loginAs(app, admin.username, admin.password);

    await request(server)
      .get('/api/v1/notes')
      .set('Authorization', bearer(adminToken))
      .expect(200)
      .expect([]);
  });
});
