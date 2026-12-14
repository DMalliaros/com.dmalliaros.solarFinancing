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
import { DEFAULT_PASSWORD, bearer, loginAs, seedUser } from './support/auth.js';
import { createTestApp, type TestApp } from './support/create-test-app.js';
import { applyMigrations } from './support/migrations.js';
import { startTestDatabase } from './support/test-database.js';

const NEW_PASSWORD = 'AnotherCorrectHorseBattery';
const UNKNOWN_USER_ID = '00000000-0000-4000-8000-000000000001';

describe('Users API (e2e)', () => {
  let container: StartedPostgreSqlContainer;
  let databaseUrl: string;
  let testApp: TestApp | undefined;
  let app: INestApplication<App>;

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
    await app.get(DataSource).query('TRUNCATE users CASCADE');
  });

  afterEach(async () => {
    await testApp?.close();
    testApp = undefined;
  });

  async function seedAdmin() {
    const admin = await seedUser(app, {
      fullName: 'Admin User',
      email: 'admin@example.com',
      role: Role.Admin,
    });
    const token = await loginAs(app, admin.email, admin.password);
    return { ...admin, token };
  }

  it('GET /users/me returns the current profile without secrets', async () => {
    const user = await seedUser(app);
    const token = await loginAs(app, user.email, user.password);

    const response = await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Authorization', bearer(token))
      .expect(200);

    expect(response.body).toMatchObject({
      id: user.id,
      fullName: 'Alice Smith',
      email: 'alice@example.com',
      role: Role.User,
      mustChangePassword: false,
    });
    expect(response.body).not.toHaveProperty('passwordHash');
    expect(response.body).not.toHaveProperty('deletedAt');
  });

  it('registers a plain user without authentication and ignores any supplied role', async () => {
    const created = await request(app.getHttpServer())
      .post('/api/v1/users')
      .send({
        fullName: ' Bob Jones ',
        email: ' Bob@Example.com ',
        password: NEW_PASSWORD,
        role: Role.Admin,
      })
      .expect(201);

    expect(created.headers['cache-control']).toBe('no-store');
    expect(created.body).toMatchObject({
      tokenType: 'Bearer',
      expiresIn: 3600,
      user: {
        fullName: 'Bob Jones',
        email: 'bob@example.com',
        role: Role.User,
        mustChangePassword: false,
      },
    });
    expect(created.body.accessToken).toEqual(expect.any(String));
    expect(created.body.user).not.toHaveProperty('passwordHash');

    await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Authorization', bearer(created.body.accessToken as string))
      .expect(200)
      .expect((res) => {
        expect(res.body).toMatchObject({
          fullName: 'Bob Jones',
          email: 'bob@example.com',
          role: Role.User,
        });
      });

    await expect(
      loginAs(app, 'bob@example.com', NEW_PASSWORD),
    ).resolves.toEqual(expect.any(String));
  });

  it('rejects duplicate emails but allows duplicate full names and invalid input', async () => {
    const register = (body: Record<string, unknown>) =>
      request(app.getHttpServer()).post('/api/v1/users').send(body);

    await register({
      fullName: 'Bob Jones',
      email: 'bob@example.com',
      password: NEW_PASSWORD,
    }).expect(201);

    await register({
      fullName: 'Bob Jones',
      email: 'bob.jones@example.com',
      password: NEW_PASSWORD,
    }).expect(201);

    await register({
      fullName: 'Another Bob',
      email: 'bob@example.com',
      password: NEW_PASSWORD,
    })
      .expect(409)
      .expect((res) => {
        expect(res.body).toMatchObject({ message: 'Email already exists' });
      });

    const invalidBodies = [
      {
        fullName: '',
        email: 'ok@example.com',
        password: NEW_PASSWORD,
      },
      {
        fullName: 'x'.repeat(101),
        email: 'ok@example.com',
        password: NEW_PASSWORD,
      },
      {
        fullName: 'Valid Name',
        email: 'not-an-email',
        password: NEW_PASSWORD,
      },
      {
        fullName: 'Valid Name',
        email: 'valid@example.com',
        password: 'short',
      },
    ];

    for (const body of invalidBodies) {
      await register(body).expect(400);
    }
  });

  it('admin resets a password with a one-time temporary password', async () => {
    const admin = await seedAdmin();
    const target = await seedUser(app, {
      fullName: 'Bob Jones',
      email: 'bob@example.com',
    });

    const reset = await request(app.getHttpServer())
      .post(`/api/v1/users/${target.id}/password-reset`)
      .set('Authorization', bearer(admin.token))
      .expect(200);

    expect(reset.headers['cache-control']).toBe('no-store');
    expect(reset.body).toMatchObject({
      userId: target.id,
      fullName: 'Bob Jones',
      email: 'bob@example.com',
      mustChangePassword: true,
    });
    expect(reset.body.temporaryPassword).toHaveLength(24);

    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: target.email, password: DEFAULT_PASSWORD })
      .expect(401);

    const temporaryPassword = reset.body.temporaryPassword as string;
    const tempToken = await loginAs(app, target.email, temporaryPassword);

    const blocked = await request(app.getHttpServer())
      .get('/api/v1/test-support')
      .set('Authorization', bearer(tempToken))
      .expect(403);
    expect(blocked.body).toMatchObject({ message: 'Password change required' });

    await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Authorization', bearer(tempToken))
      .expect(200)
      .expect((res) => {
        expect(res.body.mustChangePassword).toBe(true);
      });

    await request(app.getHttpServer())
      .put('/api/v1/users/me/password')
      .set('Authorization', bearer(tempToken))
      .send({ currentPassword: temporaryPassword, newPassword: NEW_PASSWORD })
      .expect(204);

    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: target.email, password: temporaryPassword })
      .expect(401);

    const newToken = await loginAs(app, target.email, NEW_PASSWORD);
    await request(app.getHttpServer())
      .get('/api/v1/test-support')
      .set('Authorization', bearer(newToken))
      .expect(200);
  });

  it('self-service password change validates current password, policy, and reuse', async () => {
    const user = await seedUser(app);
    const token = await loginAs(app, user.email, user.password);
    const url = '/api/v1/users/me/password';

    await request(app.getHttpServer())
      .put(url)
      .set('Authorization', bearer(token))
      .send({
        currentPassword: 'WrongCurrentPassword',
        newPassword: NEW_PASSWORD,
      })
      .expect(400)
      .expect((res) => {
        expect(res.body).toMatchObject({
          message: 'Current password is incorrect',
        });
      });

    await request(app.getHttpServer())
      .put(url)
      .set('Authorization', bearer(token))
      .send({ currentPassword: user.password, newPassword: 'short' })
      .expect(400);

    await request(app.getHttpServer())
      .put(url)
      .set('Authorization', bearer(token))
      .send({ currentPassword: user.password, newPassword: user.password })
      .expect(400)
      .expect((res) => {
        expect(res.body).toMatchObject({
          message: 'New password must differ from the current password',
        });
      });

    await request(app.getHttpServer())
      .put(url)
      .set('Authorization', bearer(token))
      .send({ currentPassword: user.password, newPassword: NEW_PASSWORD })
      .expect(204);

    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: user.email, password: user.password })
      .expect(401);
    await expect(loginAs(app, user.email, NEW_PASSWORD)).resolves.toEqual(
      expect.any(String),
    );
  });

  it('admin soft-deletes a user and cannot delete self', async () => {
    const admin = await seedAdmin();
    const target = await seedUser(app, {
      fullName: 'Bob Jones',
      email: 'bob@example.com',
    });

    await request(app.getHttpServer())
      .delete(`/api/v1/users/${target.id}`)
      .set('Authorization', bearer(admin.token))
      .expect(204);

    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: target.email, password: target.password })
      .expect(401);

    await request(app.getHttpServer())
      .delete(`/api/v1/users/${target.id}`)
      .set('Authorization', bearer(admin.token))
      .expect(404);

    await request(app.getHttpServer())
      .delete(`/api/v1/users/${admin.id}`)
      .set('Authorization', bearer(admin.token))
      .expect(409)
      .expect((res) => {
        expect(res.body).toMatchObject({
          message: 'You cannot remove your own account',
        });
      });

    await request(app.getHttpServer())
      .delete(`/api/v1/users/${UNKNOWN_USER_ID}`)
      .set('Authorization', bearer(admin.token))
      .expect(404);

    await request(app.getHttpServer())
      .delete('/api/v1/users/not-a-uuid')
      .set('Authorization', bearer(admin.token))
      .expect(400);
  });

  it('forbids non-admins from delete and reset endpoints', async () => {
    const admin = await seedAdmin();
    const user = await seedUser(app, {
      fullName: 'Bob Jones',
      email: 'bob@example.com',
    });
    const token = await loginAs(app, user.email, user.password);

    await request(app.getHttpServer())
      .delete(`/api/v1/users/${admin.id}`)
      .set('Authorization', bearer(token))
      .expect(403);

    await request(app.getHttpServer())
      .post(`/api/v1/users/${admin.id}/password-reset`)
      .set('Authorization', bearer(token))
      .expect(403);
  });
});
