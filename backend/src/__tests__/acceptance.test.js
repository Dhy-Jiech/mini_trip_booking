import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createDatabase } from '../db.js';
import { createRideRepository } from '../repositories/rideRepository.js';
import { createBookingRepository } from '../repositories/bookingRepository.js';
import { createIdempotencyRepository } from '../repositories/idempotencyRepository.js';
import { createRideService } from '../services/rideService.js';
import { createBookingService } from '../services/bookingService.js';
import { ConflictError, NotFoundError, ValidationError } from '../errors.js';

const INITIAL_SEATS = {
  R01: 3,
  R02: 1,
  R03: 0,
};

function assertSeatInvariant(rideService, bookingService) {
  const rides = rideService.listRides();
  const bookings = bookingService.listBookings();

  for (const ride of rides) {
    const bookedSeats = bookings
      .filter((b) => b.rideId === ride.id && b.status === 'BOOKED')
      .reduce((sum, b) => sum + b.seats, 0);

    assert.equal(
      ride.seatsLeft + bookedSeats,
      INITIAL_SEATS[ride.id],
      `Bất biến NFR-01 bị vi phạm cho chuyến ${ride.id}`
    );
  }
}

describe('Kịch bản kiểm thử chấp nhận T1–T12 trên SQLite :memory:', () => {
  let db;
  let rideService;
  let bookingService;
  let r02BookingId;

  before(() => {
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

  after(() => {
    db.close();
  });

  it('T1: R01 đặt 2 ghế -> totalPrice = 300000, R01 còn 1 ghế', () => {
    const booking = bookingService.createBooking({
      rideId: 'R01',
      customerName: '  Nguyễn Văn A  ',
      seats: 2,
    });

    assert.deepEqual(booking, {
      id: 'BK001',
      rideId: 'R01',
      customerName: 'Nguyễn Văn A',
      seats: 2,
      totalPrice: 300000,
      status: 'BOOKED',
    });

    const r01 = rideService.listRides().find((r) => r.id === 'R01');
    assert.equal(r01.seatsLeft, 1);
    assertSeatInvariant(rideService, bookingService);
  });

  it('T2: R02 đặt 2 ghế -> lỗi 409 không đủ ghế, R02 vẫn còn 1 ghế', () => {
    assert.throws(
      () =>
        bookingService.createBooking({
          rideId: 'R02',
          customerName: 'Trần Thị B',
          seats: 2,
        }),
      (err) => err instanceof ConflictError && err.statusCode === 409
    );

    const r02 = rideService.listRides().find((r) => r.id === 'R02');
    assert.equal(r02.seatsLeft, 1);
    assertSeatInvariant(rideService, bookingService);
  });

  it('T3: R02 đặt 1 ghế -> totalPrice = 130000, R02 còn 0 ghế', () => {
    const booking = bookingService.createBooking({
      rideId: 'R02',
      customerName: 'Trần Thị B',
      seats: 1,
    });

    assert.deepEqual(booking, {
      id: 'BK002',
      rideId: 'R02',
      customerName: 'Trần Thị B',
      seats: 1,
      totalPrice: 130000,
      status: 'BOOKED',
    });

    r02BookingId = booking.id;
    const r02 = rideService.listRides().find((r) => r.id === 'R02');
    assert.equal(r02.seatsLeft, 0);
    assertSeatInvariant(rideService, bookingService);
  });

  it('T4: Hủy đơn R02 vừa đặt -> CANCELLED, R02 còn 1 ghế', () => {
    const cancelled = bookingService.cancelBooking(r02BookingId);

    assert.deepEqual(cancelled, {
      id: 'BK002',
      status: 'CANCELLED',
      seats: 1,
      totalPrice: 130000,
    });

    const r02 = rideService.listRides().find((r) => r.id === 'R02');
    assert.equal(r02.seatsLeft, 1);
    assertSeatInvariant(rideService, bookingService);
  });

  it('T5: Hủy lại cùng đơn R02 -> lỗi 409, R02 vẫn còn 1 ghế', () => {
    assert.throws(
      () => bookingService.cancelBooking(r02BookingId),
      (err) => err instanceof ConflictError && err.statusCode === 409
    );

    const r02 = rideService.listRides().find((r) => r.id === 'R02');
    assert.equal(r02.seatsLeft, 1);
    assertSeatInvariant(rideService, bookingService);
  });

  it('T6a–T6d: Đầu vào không hợp lệ (0, 1.5, 5, chuỗi, NaN, null, tên rỗng) -> lỗi 400, không tạo đơn', () => {
    const countBefore = bookingService.listBookings().length;

    const invalidPayloads = [
      { rideId: 'R01', customerName: 'Khách', seats: 0 }, // T6a
      { rideId: 'R01', customerName: 'Khách', seats: 1.5 }, // T6b
      { rideId: 'R01', customerName: 'Khách', seats: 5 }, // T6c
      { rideId: 'R01', customerName: '', seats: 1 }, // T6d
      { rideId: 'R01', customerName: '   ', seats: 1 }, // T6d
      { rideId: 'R01', customerName: 'Khách', seats: '2' }, // BR-02 string
      { rideId: 'R01', customerName: 'Khách', seats: Number.NaN }, // BR-02 NaN
      { rideId: 'R01', customerName: 'Khách', seats: null }, // BR-02 null
      { customerName: 'Khách', seats: 1 }, // thiếu rideId
    ];

    for (const payload of invalidPayloads) {
      assert.throws(
        () => bookingService.createBooking(payload),
        (err) => err instanceof ValidationError && err.statusCode === 400
      );
    }

    assert.equal(bookingService.listBookings().length, countBefore);
    assertSeatInvariant(rideService, bookingService);
  });

  it('T7: Đặt ghế R03 (0 ghế) -> lỗi 409 hết ghế', () => {
    assert.throws(
      () =>
        bookingService.createBooking({
          rideId: 'R03',
          customerName: 'Lê Văn C',
          seats: 1,
        }),
      (err) => err instanceof ConflictError && err.statusCode === 409
    );

    assertSeatInvariant(rideService, bookingService);
  });

  it('T8: Đặt ghế với rideId không tồn tại -> lỗi 404', () => {
    assert.throws(
      () =>
        bookingService.createBooking({
          rideId: 'R99',
          customerName: 'Lê Văn C',
          seats: 1,
        }),
      (err) => err instanceof NotFoundError && err.statusCode === 404
    );

    assertSeatInvariant(rideService, bookingService);
  });

  it('T9: Hủy đơn với id không tồn tại hoặc sai định dạng -> lỗi 404', () => {
    for (const badId of ['BK999', 'BK000', 'BK1', '123', 'INVALID']) {
      assert.throws(
        () => bookingService.cancelBooking(badId),
        (err) => err instanceof NotFoundError && err.statusCode === 404
      );
    }

    assertSeatInvariant(rideService, bookingService);
  });

  it('T10: Lọc điểm đến "  HẢI PHÒNG  " -> trả về R01 và R02', () => {
    const rides = rideService.listRides('  HẢI PHÒNG  ');
    assert.deepEqual(
      rides.map((r) => r.id),
      ['R01', 'R02']
    );
  });

  it('T11: Lọc điểm đến "Ninh Bình" -> trả về R03', () => {
    const rides = rideService.listRides('Ninh Bình');
    assert.deepEqual(
      rides.map((r) => r.id),
      ['R03']
    );
  });

  it('T12: GET /bookings sau T1–T6 có đúng 2 đơn: 1 BOOKED (R01) và 1 CANCELLED (R02)', () => {
    const bookings = bookingService.listBookings();
    assert.equal(bookings.length, 2);

    assert.equal(bookings[0].rideId, 'R01');
    assert.equal(bookings[0].status, 'BOOKED');

    assert.equal(bookings[1].rideId, 'R02');
    assert.equal(bookings[1].status, 'CANCELLED');

    assertSeatInvariant(rideService, bookingService);
  });
});

