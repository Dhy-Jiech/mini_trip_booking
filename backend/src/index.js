import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDatabase } from './db.js';
import { createRideRepository } from './repositories/rideRepository.js';
import { createBookingRepository } from './repositories/bookingRepository.js';
import { createIdempotencyRepository } from './repositories/idempotencyRepository.js';
import { createRideService } from './services/rideService.js';
import { createBookingService } from './services/bookingService.js';
import { createHttpServer } from './server.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DB_PATH = process.env.DB_PATH || path.resolve(__dirname, '../trip-booking.db');

const db = createDatabase(DB_PATH);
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

const server = createHttpServer({ rideService, bookingService });

server.listen(PORT, () => {
  console.log(`Mini Trip Booking API đang chạy tại http://localhost:${PORT}`);
  console.log(`Cơ sở dữ liệu SQLite: ${DB_PATH}`);
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

