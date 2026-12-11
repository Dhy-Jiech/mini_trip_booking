import { createHash } from 'node:crypto';
import { runInTransaction } from '../db.js';
import { ConflictError, NotFoundError, ValidationError } from '../errors.js';

export function formatBookingId(numericId) {
  return `BK${String(numericId).padStart(3, '0')}`;
}

export function parseBookingId(rawId) {
  if (typeof rawId !== 'string') {
    throw new NotFoundError('Mã đơn không hợp lệ hoặc không tồn tại');
  }

  const match = /^BK(\d+)$/.exec(rawId);
  if (!match) {
    throw new NotFoundError(`Không tìm thấy đơn ${rawId}`);
  }

  const numericId = Number(match[1]);
  if (!Number.isSafeInteger(numericId) || numericId <= 0 || formatBookingId(numericId) !== rawId) {
    throw new NotFoundError(`Không tìm thấy đơn ${rawId}`);
  }

  return numericId;
}

function mapBooking(row) {
  return {
    id: formatBookingId(row.id),
    rideId: row.ride_id,
    customerName: row.customer_name,
    seats: row.seats,
    totalPrice: row.total_price,
    status: row.status,
  };
}

function hashBookingPayload({ rideId, customerName, seats }) {
  return createHash('sha256')
    .update(JSON.stringify({ rideId, customerName, seats }))
    .digest('hex');
}

function validateBookingInput(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new ValidationError('Dữ liệu đặt ghế phải là một đối tượng JSON hợp lệ');
  }

  const { rideId, customerName, seats } = input;

  if (typeof rideId !== 'string' || rideId.trim().length === 0) {
    throw new ValidationError('Mã chuyến (rideId) không được để trống');
  }

  if (typeof customerName !== 'string' || customerName.trim().length === 0) {
    throw new ValidationError('Tên khách hàng (customerName) không được để trống');
  }

  if (typeof seats !== 'number' || !Number.isInteger(seats) || seats < 1 || seats > 4) {
    throw new ValidationError('Số ghế (seats) phải là số nguyên từ 1 đến 4');
  }

  return {
    rideId: rideId.trim(),
    customerName: customerName.trim(),
    seats,
  };
}

export function createBookingService({
  db,
  rideRepository,
  bookingRepository,
  idempotencyRepository,
}) {
  return {
    createBooking(input, idempotencyKey) {
      const normalized = validateBookingInput(input);
      const normalizedKey =
        typeof idempotencyKey === 'string' && idempotencyKey.trim().length > 0
          ? idempotencyKey.trim()
          : null;
      const requestHash = normalizedKey ? hashBookingPayload(normalized) : null;

      return runInTransaction(db, () => {
        if (normalizedKey) {
          const cached = idempotencyRepository.findByKey(normalizedKey);
          if (cached) {
            if (cached.request_hash !== requestHash) {
              throw new ConflictError(
                'Idempotency-Key đã được sử dụng cho một yêu cầu đặt ghế khác'
              );
            }
            return JSON.parse(cached.response_body);
          }
        }

        const ride = rideRepository.findById(normalized.rideId);
        if (!ride) {
          throw new NotFoundError(`Không tìm thấy chuyến ${normalized.rideId}`);
        }

        const changed = rideRepository.decrementSeatsIfAvailable(ride.id, normalized.seats);
        if (changed === 0) {
          throw new ConflictError('Không đủ ghế trống');
        }

        const totalPrice = ride.price_per_seat * normalized.seats;
        const insertedId = bookingRepository.insert({
          rideId: ride.id,
          customerName: normalized.customerName,
          seats: normalized.seats,
          totalPrice,
        });

        const booking = {
          id: formatBookingId(insertedId),
          rideId: ride.id,
          customerName: normalized.customerName,
          seats: normalized.seats,
          totalPrice,
          status: 'BOOKED',
        };

        if (normalizedKey) {
          idempotencyRepository.save({
            key: normalizedKey,
            requestHash,
            statusCode: 201,
            responseBody: JSON.stringify(booking),
          });
        }

        return booking;
      });
    },

    listBookings() {
      return bookingRepository.findAll().map(mapBooking);
    },

    cancelBooking(rawId) {
      const numericId = parseBookingId(rawId);

      return runInTransaction(db, () => {
        const booking = bookingRepository.findById(numericId);
        if (!booking) {
          throw new NotFoundError(`Không tìm thấy đơn ${rawId}`);
        }

        if (booking.status === 'CANCELLED') {
          throw new ConflictError(`Đơn ${rawId} đã bị hủy trước đó`);
        }

        bookingRepository.markCancelled(numericId);
        rideRepository.incrementSeats(booking.ride_id, booking.seats);

        return {
          id: formatBookingId(booking.id),
          status: 'CANCELLED',
          seats: booking.seats,
          totalPrice: booking.total_price,
        };
      });
    },
  };
}

