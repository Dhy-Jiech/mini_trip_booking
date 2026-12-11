import { DatabaseSync } from 'node:sqlite';

const SCHEMA_AND_SEED_SQL = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS rides (
  id             TEXT PRIMARY KEY,
  route          TEXT NOT NULL,
  seats_left     INTEGER NOT NULL CHECK (seats_left >= 0),
  price_per_seat INTEGER NOT NULL CHECK (price_per_seat > 0)
);

CREATE TABLE IF NOT EXISTS bookings (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  ride_id       TEXT NOT NULL REFERENCES rides(id),
  customer_name TEXT NOT NULL CHECK (length(trim(customer_name)) > 0),
  seats         INTEGER NOT NULL CHECK (seats BETWEEN 1 AND 4),
  total_price   INTEGER NOT NULL,
  status        TEXT NOT NULL DEFAULT 'BOOKED' CHECK (status IN ('BOOKED', 'CANCELLED')),
  created_at    TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS idempotency_keys (
  key           TEXT PRIMARY KEY,
  request_hash  TEXT NOT NULL,
  status_code   INTEGER NOT NULL,
  response_body TEXT NOT NULL,
  created_at    TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT OR IGNORE INTO rides (id, route, seats_left, price_per_seat) VALUES
  ('R01', 'Hà Nội – Hải Phòng', 3, 150000),
  ('R02', 'Hà Nội – Hải Phòng', 1, 130000),
  ('R03', 'Hà Nội – Ninh Bình', 0, 120000);
`;

export function createDatabase(dbPath = 'trip-booking.db') {
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');

  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
    db.exec('PRAGMA busy_timeout = 5000;');
  }

  db.exec(SCHEMA_AND_SEED_SQL);
  return db;
}

export function runInTransaction(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Ignore rollback errors if transaction is already closed
    }
    throw error;
  }
}

