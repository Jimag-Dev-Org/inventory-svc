import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from './app.module.js';
import { PrismaService } from './prisma.service.js';
import { config } from './config.js';

// The HTTP contract, end to end through Nest, with the database stubbed.
const prisma = {
  car: {
    findUnique: vi.fn(async ({ where }: { where: { id: string } }) =>
      where.id === 'car1' ? { id: 'car1', images: [] } : null),
    count: vi.fn(async () => 0),
    findMany: vi.fn(async () => []),
    create: vi.fn(async ({ data }: { data: object }) => ({ id: 'new', ...data })),
  },
  $transaction: vi.fn(async (ops: Promise<unknown>[]) => Promise.all(ops)),
  $queryRaw: vi.fn(async () => [{ 1: 1 }]),
  $connect: vi.fn(),
  $disconnect: vi.fn(),
};

const validCar = {
  vin: '1HGCM82633A004352', make: 'Toyota', model: 'Camry',
  year: 2019, priceCents: 1650000, mileage: 42000,
};

let app: INestApplication;

beforeAll(async () => {
  const mod = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService).useValue(prisma)
    .compile();
  app = mod.createNestApplication();
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }));
  app.setGlobalPrefix('api');
  await app.init();
});

afterAll(() => app.close());

describe('read endpoints', () => {
  it('lists cars with pagination defaults', async () => {
    const res = await request(app.getHttpServer()).get('/api/cars').expect(200);
    expect(res.body).toEqual({ items: [], page: 1, pageSize: 12, total: 0 });
  });

  it('rejects an out-of-range pageSize', async () => {
    await request(app.getHttpServer()).get('/api/cars?pageSize=1000').expect(400);
  });

  it('returns 404 for an unknown car', async () => {
    await request(app.getHttpServer()).get('/api/cars/nope').expect(404);
  });

  it('readyz checks the database', async () => {
    await request(app.getHttpServer()).get('/api/readyz').expect(200);
  });
});

describe('writes are closed unless enabled', () => {
  it('rejects create when WRITES_ENABLED is off', async () => {
    config.writesEnabled = false;
    await request(app.getHttpServer()).post('/api/cars').send(validCar).expect(403);
  });

  it('rejects presign when WRITES_ENABLED is off', async () => {
    config.writesEnabled = false;
    await request(app.getHttpServer())
      .post('/api/cars/car1/images/presign').send({ contentType: 'image/jpeg' }).expect(403);
  });
});

describe('with writes enabled', () => {
  beforeAll(() => { config.writesEnabled = true; });

  it('creates a valid car', async () => {
    await request(app.getHttpServer()).post('/api/cars').send(validCar).expect(201);
  });

  it('rejects an invalid VIN', async () => {
    await request(app.getHttpServer()).post('/api/cars').send({ ...validCar, vin: 'IOQ' }).expect(400);
  });

  it('rejects unknown fields instead of silently dropping them', async () => {
    await request(app.getHttpServer()).post('/api/cars').send({ ...validCar, sellerId: 'x' }).expect(400);
  });

  it('refuses SVG uploads', async () => {
    await request(app.getHttpServer())
      .post('/api/cars/car1/images/presign').send({ contentType: 'image/svg+xml' }).expect(400);
  });

  it('refuses an image key from another listing', async () => {
    config.s3Bucket = 'test-bucket';
    await request(app.getHttpServer())
      .post('/api/cars/car1/images').send({ key: 'cars/other/x.jpg' }).expect(400);
  });
});
