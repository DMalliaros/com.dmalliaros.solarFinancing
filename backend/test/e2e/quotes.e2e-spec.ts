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
import { bearer, createAdmin, createUser } from './support/auth.js';
import { createTestApp, type TestApp } from './support/create-test-app.js';
import { applyMigrations } from './support/migrations.js';
import { createQuoteViaApi } from './support/quotes.js';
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
    const user = await createUser(app);
    ownerId = user.id;
    token = user.token;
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
    const created = await createQuoteViaApi(app, token, {
      address: ' 12 Solar Street, Athens ',
      downPayment: 1000,
    });

    expect(created).toMatchObject({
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
    expect(created).not.toHaveProperty('ownerId');
    expect(
      new Date(created.expiresAt).getTime() -
        new Date(created.createdAt).getTime(),
    ).toBe(7 * 24 * 60 * 60 * 1000);

    const fetched = await request(app.getHttpServer())
      .get(`/api/v1/quotes/${created.id}`)
      .set('Authorization', bearer(token))
      .expect(200);
    expect(fetched.body).toEqual(created);
  });

  it('defaults the down payment to zero and assigns bands B and C', async () => {
    const bandB = await createQuoteViaApi(app, token, {
      address: 'Large roof',
      systemSizeKw: 10,
    });

    expect(bandB).toMatchObject({
      downPayment: 0,
      systemPrice: 12000,
      principal: 12000,
      riskBand: 'B',
      apr: 8.9,
    });
    expect(bandB.offers).toHaveLength(3);
    expect(bandB.offers[0]).toMatchObject({
      termYears: 5,
      apr: 8.9,
      principalUsed: 12000,
    });

    const bandC = await createQuoteViaApi(app, token, {
      address: 'Small home',
      monthlyConsumptionKwh: 200,
      systemSizeKw: 3,
    });

    expect(bandC).toMatchObject({
      systemPrice: 3600,
      principal: 3600,
      riskBand: 'C',
      apr: 11.9,
    });
    expect(bandC.offers.every((offer) => offer.apr === 11.9)).toBe(true);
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
    const first = await createQuoteViaApi(app, token, {
      address: 'First',
      monthlyConsumptionKwh: 300,
      systemSizeKw: 4,
    });

    await new Promise((resolve) => setTimeout(resolve, 5));

    const second = await createQuoteViaApi(app, token, { address: 'Second' });

    const listed = await request(app.getHttpServer())
      .get('/api/v1/quotes')
      .set('Authorization', bearer(token))
      .expect(200);
    expect(
      listed.body.results.map((quote: { id: string }) => quote.id),
    ).toEqual([second.id, first.id]);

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

    const aliceQuote = await createQuoteViaApi(app, token, {
      address: 'Alice home',
    });

    const bob = await createUser(app, { email: 'bob@example.com' });

    await request(server)
      .get(`/api/v1/quotes/${aliceQuote.id}`)
      .set('Authorization', bearer(bob.token))
      .expect(404);

    await request(server)
      .get('/api/v1/quotes')
      .set('Authorization', bearer(bob.token))
      .expect(200)
      .expect({ results: [] });

    const admin = await createAdmin(app);

    await request(server)
      .get(`/api/v1/quotes/${aliceQuote.id}`)
      .set('Authorization', bearer(admin.token))
      .expect(404);
  });

  it('allows only admins to list all quotes with owner info and filter by owner', async () => {
    const server = app.getHttpServer();

    const aliceQuote = await createQuoteViaApi(app, token, {
      address: 'Alice home',
    });

    await new Promise((resolve) => setTimeout(resolve, 5));

    const bob = await createUser(app, {
      fullName: 'Bob Jones',
      email: 'bob@example.com',
    });
    const bobQuote = await createQuoteViaApi(app, bob.token, {
      address: 'Bob home',
    });

    await request(server).get('/api/v1/quotes/admin').expect(401);
    await request(server)
      .get('/api/v1/quotes/admin')
      .set('Authorization', bearer(token))
      .expect(403);

    const admin = await createAdmin(app);

    const all = await request(server)
      .get('/api/v1/quotes/admin')
      .query({ search: 'EXAMPLE.COM' })
      .set('Authorization', bearer(admin.token))
      .expect(200);

    expect(all.body.results.map((quote: { id: string }) => quote.id)).toEqual([
      bobQuote.id,
      aliceQuote.id,
    ]);
    expect(all.body.results[0]).toMatchObject({
      id: bobQuote.id,
      address: 'Bob home',
      owner: {
        id: bob.id,
        fullName: 'Bob Jones',
        email: 'bob@example.com',
      },
    });
    expect(all.body.results[1]).toMatchObject({
      id: aliceQuote.id,
      owner: {
        id: ownerId,
        fullName: 'Alice Smith',
        email: 'alice@example.com',
      },
    });
    expect(all.body.results[1]).not.toHaveProperty('passwordHash');

    const byName = await request(server)
      .get('/api/v1/quotes/admin')
      .query({ search: ' BOB ' })
      .set('Authorization', bearer(admin.token))
      .expect(200);
    expect(
      byName.body.results.map((quote: { id: string }) => quote.id),
    ).toEqual([bobQuote.id]);

    const byEmail = await request(server)
      .get('/api/v1/quotes/admin')
      .query({ search: 'ALICE@EXAMPLE.COM' })
      .set('Authorization', bearer(admin.token))
      .expect(200);
    expect(
      byEmail.body.results.map((quote: { id: string }) => quote.id),
    ).toEqual([aliceQuote.id]);

    const byPartial = await request(server)
      .get('/api/v1/quotes/admin')
      .query({ search: 'jones' })
      .set('Authorization', bearer(admin.token))
      .expect(200);
    expect(
      byPartial.body.results.map((quote: { id: string }) => quote.id),
    ).toEqual([bobQuote.id]);

    await request(server)
      .get('/api/v1/quotes/admin')
      .query({ search: 'nobody' })
      .set('Authorization', bearer(admin.token))
      .expect(200)
      .expect({ results: [] });

    await request(server)
      .get('/api/v1/quotes/admin')
      .query({ search: '%' })
      .set('Authorization', bearer(admin.token))
      .expect(200)
      .expect({ results: [] });

    await request(server)
      .get('/api/v1/quotes/admin')
      .set('Authorization', bearer(admin.token))
      .expect(400);

    await request(server)
      .get('/api/v1/quotes/admin')
      .query({ search: '   ' })
      .set('Authorization', bearer(admin.token))
      .expect(400);

    await request(server)
      .get('/api/v1/quotes/admin')
      .query({ search: 'a'.repeat(255) })
      .set('Authorization', bearer(admin.token))
      .expect(400);

    await request(server)
      .get('/api/v1/quotes/admin?search=a&search=b')
      .set('Authorization', bearer(admin.token))
      .expect(400);
  });

  it('blocks admin quote listing while a password change is required', async () => {
    const admin = await createAdmin(app, { mustChangePassword: true });

    await request(app.getHttpServer())
      .get('/api/v1/quotes/admin')
      .set('Authorization', bearer(admin.token))
      .expect(403)
      .expect((res) => {
        expect(res.body).toMatchObject({ message: 'Password change required' });
      });
  });

  it('blocks quote requests while a password change is required', async () => {
    const user = await createUser(app, {
      email: 'bob@example.com',
      mustChangePassword: true,
    });

    await request(app.getHttpServer())
      .get('/api/v1/quotes')
      .set('Authorization', bearer(user.token))
      .expect(403)
      .expect((res) => {
        expect(res.body).toMatchObject({ message: 'Password change required' });
      });
  });
});
