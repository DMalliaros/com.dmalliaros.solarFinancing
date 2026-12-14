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
import { createQuote } from '../../src/quotes/domain/quote.js';
import { QuoteRepository } from '../../src/quotes/repository/quote.repository.js';
import { Role } from '../../src/users/domain/role.js';
import { bearer, loginAs, seedUser } from './support/auth.js';
import { createTestApp, type TestApp } from './support/create-test-app.js';
import { applyMigrations } from './support/migrations.js';
import { startTestDatabase } from './support/test-database.js';

const UNKNOWN_QUOTE_ID = '00000000-0000-4000-8000-000000000099';

describe('Quotes API (e2e)', () => {
  let container: StartedPostgreSqlContainer;
  let databaseUrl: string;
  let testApp: TestApp | undefined;
  let app: INestApplication<App>;
  let token: string;
  let ownerId: string;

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
    await app.get(DataSource).query('TRUNCATE quotes, users');
    const user = await seedUser(app);
    ownerId = user.id;
    token = await loginAs(app, user.email, user.password);
  });

  afterEach(async () => {
    await testApp?.close();
    testApp = undefined;
  });

  it('requires authentication for quote endpoints', async () => {
    await request(app.getHttpServer()).get('/api/v1/quotes').expect(401);
    await request(app.getHttpServer())
      .post('/api/v1/quotes')
      .send({
        address: '12 Solar Street, Athens',
        monthlyConsumptionKwh: 500,
        systemSizeKw: 5,
      })
      .expect(401);
    await request(app.getHttpServer())
      .get(`/api/v1/quotes/${UNKNOWN_QUOTE_ID}`)
      .expect(401);
  });

  it('creates a quote, returns its calculation and id, and retrieves it later', async () => {
    const created = await request(app.getHttpServer())
      .post('/api/v1/quotes')
      .set('Authorization', bearer(token))
      .send({
        address: ' 12 Solar Street, Athens ',
        monthlyConsumptionKwh: 500,
        systemSizeKw: 5,
        downPayment: 1000,
      })
      .expect(201);

    expect(created.body).toMatchObject({
      id: expect.any(String),
      currency: 'EUR',
      address: '12 Solar Street, Athens',
      monthlyConsumptionKwh: 500,
      systemSizeKw: 5,
      downPayment: 1000,
      systemPrice: 6000,
      principal: 5000,
      riskBand: 'A',
      apr: 6.9,
      offers: [
        {
          termYears: 5,
          apr: 6.9,
          principalUsed: 5000,
          monthlyPayment: 98.77,
        },
        {
          termYears: 10,
          apr: 6.9,
          principalUsed: 5000,
          monthlyPayment: 57.8,
        },
        {
          termYears: 15,
          apr: 6.9,
          principalUsed: 5000,
          monthlyPayment: 44.66,
        },
      ],
      createdAt: expect.any(String),
      expiresAt: expect.any(String),
    });
    expect(created.body).not.toHaveProperty('ownerId');
    expect(
      new Date(created.body.expiresAt).getTime() -
        new Date(created.body.createdAt).getTime(),
    ).toBe(7 * 24 * 60 * 60 * 1000);

    const fetched = await request(app.getHttpServer())
      .get(`/api/v1/quotes/${created.body.id}`)
      .set('Authorization', bearer(token))
      .expect(200);
    expect(fetched.body).toEqual(created.body);
  });

  it('defaults the down payment to zero and assigns bands B and C', async () => {
    const bandB = await request(app.getHttpServer())
      .post('/api/v1/quotes')
      .set('Authorization', bearer(token))
      .send({
        address: 'Large roof',
        monthlyConsumptionKwh: 500,
        systemSizeKw: 10,
      })
      .expect(201);

    expect(bandB.body).toMatchObject({
      downPayment: 0,
      systemPrice: 12000,
      principal: 12000,
      riskBand: 'B',
      apr: 8.9,
    });
    expect(bandB.body.offers).toHaveLength(3);
    expect(bandB.body.offers[0]).toMatchObject({
      termYears: 5,
      apr: 8.9,
      principalUsed: 12000,
    });

    const bandC = await request(app.getHttpServer())
      .post('/api/v1/quotes')
      .set('Authorization', bearer(token))
      .send({
        address: 'Small home',
        monthlyConsumptionKwh: 200,
        systemSizeKw: 3,
      })
      .expect(201);

    expect(bandC.body).toMatchObject({
      systemPrice: 3600,
      principal: 3600,
      riskBand: 'C',
      apr: 11.9,
    });
    expect(
      bandC.body.offers.every((offer: { apr: number }) => offer.apr === 11.9),
    ).toBe(true);
  });

  it('rejects invalid quote requests', async () => {
    const invalidBodies = [
      {},
      { address: '   ', monthlyConsumptionKwh: 500, systemSizeKw: 5 },
      { address: 'Home', monthlyConsumptionKwh: -1, systemSizeKw: 5 },
      { address: 'Home', monthlyConsumptionKwh: 500, systemSizeKw: 0 },
      { address: 'Home', monthlyConsumptionKwh: 500, systemSizeKw: -5 },
      {
        address: 'Home',
        monthlyConsumptionKwh: 500,
        systemSizeKw: 5,
        downPayment: -1,
      },
      {
        address: 'Home',
        monthlyConsumptionKwh: 500,
        systemSizeKw: 5,
        downPayment: 6000,
      },
      {
        address: 'Home',
        monthlyConsumptionKwh: 500,
        systemSizeKw: 5,
        downPayment: 7000,
      },
      { address: 'Home', monthlyConsumptionKwh: 500.1234, systemSizeKw: 5 },
      {
        address: 'Home',
        monthlyConsumptionKwh: 500,
        systemSizeKw: 5,
        downPayment: 10.123,
      },
    ];

    for (const body of invalidBodies) {
      await request(app.getHttpServer())
        .post('/api/v1/quotes')
        .set('Authorization', bearer(token))
        .send(body)
        .expect(400);
    }

    await request(app.getHttpServer())
      .post('/api/v1/quotes')
      .set('Authorization', bearer(token))
      .send({
        address: 'Home',
        monthlyConsumptionKwh: 500,
        systemSizeKw: 5,
        downPayment: 6000,
      })
      .expect(400)
      .expect((res) => {
        expect(res.body).toMatchObject({
          message: 'downPayment must be less than systemPrice',
        });
      });
  });

  it('lists quotes newest first and validates quote ids', async () => {
    const first = await request(app.getHttpServer())
      .post('/api/v1/quotes')
      .set('Authorization', bearer(token))
      .send({
        address: 'First',
        monthlyConsumptionKwh: 300,
        systemSizeKw: 4,
      })
      .expect(201);

    await new Promise((resolve) => setTimeout(resolve, 5));

    const second = await request(app.getHttpServer())
      .post('/api/v1/quotes')
      .set('Authorization', bearer(token))
      .send({
        address: 'Second',
        monthlyConsumptionKwh: 500,
        systemSizeKw: 5,
      })
      .expect(201);

    const listed = await request(app.getHttpServer())
      .get('/api/v1/quotes')
      .set('Authorization', bearer(token))
      .expect(200);
    expect(
      listed.body.results.map((quote: { id: string }) => quote.id),
    ).toEqual([second.body.id, first.body.id]);

    await request(app.getHttpServer())
      .get('/api/v1/quotes/not-a-uuid')
      .set('Authorization', bearer(token))
      .expect(400);

    await request(app.getHttpServer())
      .get(`/api/v1/quotes/${UNKNOWN_QUOTE_ID}`)
      .set('Authorization', bearer(token))
      .expect(404);
  });

  it('returns only the latest 50 quotes', async () => {
    const quoteRepository = app.get(QuoteRepository);
    for (let index = 0; index < 55; index += 1) {
      await quoteRepository.save(
        createQuote(
          ownerId,
          {
            address: `Quote ${index}`,
            monthlyConsumptionKwh: 500,
            systemSizeKw: 5,
            downPayment: 1000,
          },
          {
            expirationDays: 7,
            now: new Date(Date.UTC(2026, 0, 1, 0, 0, index)),
          },
        ),
      );
    }

    const listed = await request(app.getHttpServer())
      .get('/api/v1/quotes')
      .set('Authorization', bearer(token))
      .expect(200);

    expect(listed.body.results).toHaveLength(50);
    expect(listed.body.results[0].address).toBe('Quote 54');
    expect(listed.body.results[49].address).toBe('Quote 5');
  });

  it('isolates quotes per user, including from admins', async () => {
    const server = app.getHttpServer();

    const aliceQuote = await request(server)
      .post('/api/v1/quotes')
      .set('Authorization', bearer(token))
      .send({
        address: 'Alice home',
        monthlyConsumptionKwh: 500,
        systemSizeKw: 5,
      })
      .expect(201);

    const bob = await seedUser(app, { email: 'bob@example.com' });
    const bobToken = await loginAs(app, bob.email, bob.password);

    await request(server)
      .get(`/api/v1/quotes/${aliceQuote.body.id}`)
      .set('Authorization', bearer(bobToken))
      .expect(404);

    await request(server)
      .get('/api/v1/quotes')
      .set('Authorization', bearer(bobToken))
      .expect(200)
      .expect({ results: [] });

    const admin = await seedUser(app, {
      email: 'admin@example.com',
      role: Role.Admin,
    });
    const adminToken = await loginAs(app, admin.email, admin.password);

    await request(server)
      .get(`/api/v1/quotes/${aliceQuote.body.id}`)
      .set('Authorization', bearer(adminToken))
      .expect(404);
  });

  it('blocks quote requests while a password change is required', async () => {
    const user = await seedUser(app, {
      email: 'bob@example.com',
      mustChangePassword: true,
    });
    const tempToken = await loginAs(app, user.email, user.password);

    await request(app.getHttpServer())
      .get('/api/v1/quotes')
      .set('Authorization', bearer(tempToken))
      .expect(403)
      .expect((res) => {
        expect(res.body).toMatchObject({ message: 'Password change required' });
      });
  });
});
