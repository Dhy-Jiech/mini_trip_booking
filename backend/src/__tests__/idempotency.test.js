import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createDatabase } from '../db.js';
import { createRideRepository } from '../repositories/rideRepository.js';
import { createBookingRepository } from '../repositories/bookingRepository.js';
import { createIdempotencyRepository } from '../repositories/idempotencyRepository.js';
import { createRideService } from '../services/rideService.js';
import { createBookingService } from '../services/bookingService.js';
import { ConflictError } from '../errors.js';

describe('Idempotency-Key cho POST /bookings', () => {
  let db;
  let rideService;
  let bookingService;

  beforeEach(() => {
    db = createDatabase(':memory:');
    const rideRepository = createRideRepository(db);
    const bookingRepository = createBookingRepository(db);
    const idempotencyRepository = createIdempotencyRepository(db);

    rideService = createRideService({ rideRepository });
    bookingService = createBookingService({
      db,
      rideRepository,
      bookingRepository,
      idempotencyRepository,
    });
  });

  afterEach(() => {
    db.close();
  });

  it('Trả về cùng một đơn và không trừ ghế lần 2 khi gửi trùng Idempotency-Key với cùng payload', () => {
    const key = 'req-booking-001';
    const payload = { rideId: 'R01', customerName: 'Nguyễn Văn A', seats: 2 };

    const first = bookingService.createBooking(payload, key);
    const second = bookingService.createBooking(payload, key);

    assert.deepEqual(second, first);
    assert.equal(bookingService.listBookings().length, 1);

    const r01 = rideService.listRides().find((r) => r.id === 'R01');
    assert.equal(r01.seatsLeft, 1);
  });

  it('Trả về 409 Conflict khi tái sử dụng Idempotency-Key với payload khác', () => {
    const key = 'req-booking-002';

    bookingService.createBooking(
      { rideId: 'R01', customerName: 'Nguyễn Văn A', seats: 1 },
      key
    );

    assert.throws(
      () =>
        bookingService.createBooking(
          { rideId: 'R01', customerName: 'Nguyễn Văn A', seats: 2 },
          key
        ),
      (err) => err instanceof ConflictError && err.statusCode === 409
    );

    assert.equal(bookingService.listBookings().length, 1);
    const r01 = rideService.listRides().find((r) => r.id === 'R01');
    assert.equal(r01.seatsLeft, 2);
  });
});

