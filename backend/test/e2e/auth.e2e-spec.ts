import type { StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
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
import { UsersService } from '../../src/users/service/users.service.js';
import { loginAs, seedUser } from './support/auth.js';
import { createTestApp, type TestApp } from './support/create-test-app.js';
import { applyMigrations } from './support/migrations.js';
import { startTestDatabase } from './support/test-database.js';

describe('Auth API (e2e)', () => {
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

  it('logs in with valid credentials and returns a usable bearer token', async () => {
    const user = await seedUser(app);

    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: user.email, password: user.password })
      .expect(200);

    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.body).toMatchObject({
      tokenType: 'Bearer',
      expiresIn: 3600,
      role: Role.User,
      user: {
        id: user.id,
        fullName: 'Alice Smith',
        email: 'alice@example.com',
        role: Role.User,
        mustChangePassword: false,
      },
    });
    expect(response.body.accessToken).toEqual(expect.any(String));
    expect(response.body.user).not.toHaveProperty('passwordHash');

    await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${response.body.accessToken}`)
      .expect(200)
      .expect((res) => {
        expect(res.body.fullName).toBe('Alice Smith');
        expect(res.body.email).toBe('alice@example.com');
      });
  });

  it('logs in case-insensitively by email', async () => {
    const user = await seedUser(app);

    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: ' ALICE@Example.COM ', password: user.password })
      .expect(200);

    expect(response.body.user).toMatchObject({
      id: user.id,
      email: 'alice@example.com',
    });
    expect(response.body.role).toBe(Role.User);
  });

  it('returns the admin role for an admin login', async () => {
    const admin = await seedUser(app, {
      email: 'admin@example.com',
      role: Role.Admin,
    });

    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: admin.email, password: admin.password })
      .expect(200);

    expect(response.body).toMatchObject({
      role: Role.Admin,
      user: { role: Role.Admin },
    });
  });

  it('returns a generic 401 for unknown, deleted, and wrong-password logins', async () => {
    const user = await seedUser(app);
    const deleted = await seedUser(app, {
      fullName: 'Bob Jones',
      email: 'bob@example.com',
    });
    await app.get(UsersService).remove(deleted.id, user.id);

    for (const body of [
      { email: user.email, password: 'WrongPassword123' },
      { email: 'nobody@example.com', password: user.password },
      { email: deleted.email, password: deleted.password },
    ]) {
      const response = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send(body)
        .expect(401);

      expect(response.body).toMatchObject({ message: 'Invalid credentials' });
    }
  });

  it('rejects an invalid login body', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: '', password: '' })
      .expect(400);
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'not-an-email', password: 'CorrectHorseBatteryStaple' })
      .expect(400);
  });

  it('keeps health and login public while protecting non-public routes', async () => {
    await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    const response = await request(app.getHttpServer())
      .get('/api/v1/test-support')
      .expect(401);

    expect(response.headers['www-authenticate']).toBe('Bearer');
    expect(response.headers['x-correlation-id']).toEqual(expect.any(String));
  });

  it('rejects malformed and invalid tokens', async () => {
    const server = app.getHttpServer();

    await request(server)
      .get('/api/v1/test-support')
      .set('Authorization', 'Token abc')
      .expect(401);
    await request(server)
      .get('/api/v1/test-support')
      .set('Authorization', 'Bearer not-a-jwt')
      .expect(401);
  });

  it('rejects expired, wrong-issuer, and wrong-secret tokens', async () => {
    const user = await seedUser(app);
    const jwt = app.get(JwtService);
    const payload = {
      sub: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      pwdChangeRequired: false,
    };

    const expired = await jwt.signAsync(payload, { expiresIn: -10 });
    const wrongIssuer = await jwt.signAsync(payload, {
      issuer: 'another-issuer',
    });
    const otherJwt = new JwtService({
      secret: 'another-secret-that-is-at-least-32-characters',
      signOptions: {
        algorithm: 'HS256',
        issuer: 'scaffolding-api-staging',
        audience: 'scaffolding-web-staging',
      },
    });
    const wrongSecret = await otherJwt.signAsync(payload);

    for (const token of [expired, wrongIssuer, wrongSecret]) {
      await request(app.getHttpServer())
        .get('/api/v1/test-support')
        .set('Authorization', `Bearer ${token}`)
        .expect(401)
        .expect('WWW-Authenticate', 'Bearer');
    }
  });

  it('keeps admin-only user administration endpoints protected', async () => {
    const user = await seedUser(app);
    const token = await loginAs(app, user.email, user.password);
    const url = `/api/v1/users/${user.id}/password-reset`;

    await request(app.getHttpServer()).post(url).expect(401);

    const response = await request(app.getHttpServer())
      .post(url)
      .set('Authorization', `Bearer ${token}`)
      .expect(403);

    expect(response.body).toMatchObject({
      message: 'Insufficient permissions',
    });
  });

  it('allows unauthenticated self-registration and always assigns the user role', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/users')
      .send({
        fullName: 'New User',
        email: 'newuser@example.com',
        password: 'AnotherCorrectHorseBattery',
        role: Role.Admin,
      })
      .expect(201);

    expect(response.body).toMatchObject({
      tokenType: 'Bearer',
      role: Role.User,
      user: {
        fullName: 'New User',
        email: 'newuser@example.com',
        role: Role.User,
        mustChangePassword: false,
      },
    });
    expect(response.body.accessToken).toEqual(expect.any(String));
  });

  it('restricts users who must change their password to profile and password routes', async () => {
    await seedUser(app, {
      fullName: 'Admin User',
      email: 'admin@example.com',
      role: Role.Admin,
    });
    const user = await seedUser(app, {
      fullName: 'Bob Jones',
      email: 'bob@example.com',
      mustChangePassword: true,
    });
    const token = await loginAs(app, user.email, user.password);

    await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const blocked = await request(app.getHttpServer())
      .get('/api/v1/test-support')
      .set('Authorization', `Bearer ${token}`)
      .expect(403);

    expect(blocked.body).toMatchObject({ message: 'Password change required' });

    await request(app.getHttpServer())
      .put('/api/v1/users/me/password')
      .set('Authorization', `Bearer ${token}`)
      .send({
        currentPassword: user.password,
        newPassword: 'AnotherCorrectHorseBattery',
      })
      .expect(204);

    const freshToken = await loginAs(
      app,
      user.email,
      'AnotherCorrectHorseBattery',
    );
    await request(app.getHttpServer())
      .get('/api/v1/test-support')
      .set('Authorization', `Bearer ${freshToken}`)
      .expect(200);
  });

  it('returns forbidden with a correlation ID for admin-only routes', async () => {
    const user = await seedUser(app);
    const token = await loginAs(app, user.email, user.password);

    const response = await request(app.getHttpServer())
      .delete(`/api/v1/users/${user.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(403);

    expect(response.headers['x-correlation-id']).toEqual(expect.any(String));
  });
});
