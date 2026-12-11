import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createDatabase } from '../db.js';
import { createRideRepository } from '../repositories/rideRepository.js';
import { createBookingRepository } from '../repositories/bookingRepository.js';
import { createIdempotencyRepository } from '../repositories/idempotencyRepository.js';
import { createRideService } from '../services/rideService.js';
import { createBookingService } from '../services/bookingService.js';
import { createHttpServer } from '../server.js';

describe('HTTP Server, Router thủ công, CORS và xử lý lỗi JSON', () => {
  let db;
  let server;
  let baseUrl;

  before(async () => {
    db = createDatabase(':memory:');
    const rideRepository = createRideRepository(db);
    const bookingRepository = createBookingRepository(db);
    const idempotencyRepository = createIdempotencyRepository(db);

    const rideService = createRideService({ rideRepository });
    const bookingService = createBookingService({
      db,
      rideRepository,
      bookingRepository,
      idempotencyRepository,
    });

    server = createHttpServer({ rideService, bookingService });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    db.close();
  });

  it('Trả về 204 và đầy đủ header CORS cho yêu cầu OPTIONS', async () => {
    const res = await fetch(`${baseUrl}/bookings`, { method: 'OPTIONS' });
    assert.equal(res.status, 204);
    assert.equal(res.headers.get('access-control-allow-origin'), '*');
    assert.match(res.headers.get('access-control-allow-methods') ?? '', /PATCH/);
    assert.match(res.headers.get('access-control-allow-headers') ?? '', /Idempotency-Key/);
  });

  it('Trả về 404 JSON cho đường dẫn hoặc phương thức không hỗ trợ (NFR-09)', async () => {
    const notFoundPath = await fetch(`${baseUrl}/unknown`);
    assert.equal(notFoundPath.status, 404);
    assert.match(notFoundPath.headers.get('content-type') ?? '', /application\/json/);
    const body1 = await notFoundPath.json();
    assert.equal(typeof body1.error, 'string');

    const unsupportedMethod = await fetch(`${baseUrl}/rides`, { method: 'DELETE' });
    assert.equal(unsupportedMethod.status, 404);
    const body2 = await unsupportedMethod.json();
    assert.equal(typeof body2.error, 'string');
  });

  it('Trả về 400 JSON khi POST /bookings có JSON body sai cú pháp', async () => {
    const res = await fetch(`${baseUrl}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{ invalid json',
    });

    assert.equal(res.status, 400);
    const data = await res.json();
    assert.equal(typeof data.error, 'string');
  });

  it('Thực hiện đầy đủ vòng đời GET /rides -> POST /bookings (Idempotency-Key) -> GET /bookings -> PATCH /bookings/:id/cancel', async () => {
    const ridesRes = await fetch(`${baseUrl}/rides?to=${encodeURIComponent('  HẢI PHÒNG  ')}`);
    assert.equal(ridesRes.status, 200);
    const rides = await ridesRes.json();
    assert.deepEqual(
      rides.map((r) => r.id),
      ['R01', 'R02']
    );

    const key = 'http-idem-001';
    const postRes1 = await fetch(`${baseUrl}/bookings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': key,
      },
      body: JSON.stringify({
        rideId: 'R01',
        customerName: 'Nguyễn Văn A',
        seats: 2,
      }),
    });
    assert.equal(postRes1.status, 201);
    const created1 = await postRes1.json();
    assert.equal(created1.id, 'BK001');
    assert.equal(created1.totalPrice, 300000);

    const postRes2 = await fetch(`${baseUrl}/bookings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': key,
      },
      body: JSON.stringify({
        rideId: 'R01',
        customerName: 'Nguyễn Văn A',
        seats: 2,
      }),
    });
    assert.equal(postRes2.status, 201);
    const created2 = await postRes2.json();
    assert.deepEqual(created2, created1);

    const bookingsRes = await fetch(`${baseUrl}/bookings`);
    assert.equal(bookingsRes.status, 200);
    const bookings = await bookingsRes.json();
    assert.equal(bookings.length, 1);

    const cancelRes = await fetch(`${baseUrl}/bookings/BK001/cancel`, {
      method: 'PATCH',
    });
    assert.equal(cancelRes.status, 200);
    const cancelled = await cancelRes.json();
    assert.deepEqual(cancelled, {
      id: 'BK001',
      status: 'CANCELLED',
      seats: 2,
      totalPrice: 300000,
    });
  });
});

