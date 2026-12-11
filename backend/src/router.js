import { NotFoundError } from './errors.js';

const CANCEL_BOOKING_REGEX = /^\/bookings\/([^/]+)\/cancel$/;

export function createRouter({ rideService, bookingService }) {
  return function route({ method, pathname, searchParams, body, headers = {} }) {
    if (method === 'GET' && pathname === '/rides') {
      const to = searchParams.get('to') ?? undefined;
      return {
        statusCode: 200,
        data: rideService.listRides(to),
      };
    }

    if (method === 'POST' && pathname === '/bookings') {
      const idempotencyKey = headers['idempotency-key'];
      return {
        statusCode: 201,
        data: bookingService.createBooking(body, idempotencyKey),
      };
    }

    if (method === 'GET' && pathname === '/bookings') {
      return {
        statusCode: 200,
        data: bookingService.listBookings(),
      };
    }

    if (method === 'PATCH') {
      const match = CANCEL_BOOKING_REGEX.exec(pathname);
      if (match) {
        let bookingId;
        try {
          bookingId = decodeURIComponent(match[1]);
        } catch {
          throw new NotFoundError('Mã đơn không hợp lệ');
        }
        return {
          statusCode: 200,
          data: bookingService.cancelBooking(bookingId),
        };
      }
    }

    throw new NotFoundError(
      'Không tìm thấy đường dẫn hoặc phương thức không được hỗ trợ'
    );
  };
}

