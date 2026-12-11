export function createBookingRepository(db) {
  const findAllStmt = db.prepare(
    'SELECT id, ride_id, customer_name, seats, total_price, status, created_at FROM bookings ORDER BY id ASC'
  );
  const findByIdStmt = db.prepare(
    'SELECT id, ride_id, customer_name, seats, total_price, status, created_at FROM bookings WHERE id = ?'
  );
  const insertStmt = db.prepare(
    `INSERT INTO bookings (ride_id, customer_name, seats, total_price, status)
     VALUES (?, ?, ?, ?, 'BOOKED')`
  );
  const markCancelledStmt = db.prepare(
    `UPDATE bookings SET status = 'CANCELLED' WHERE id = ? AND status = 'BOOKED'`
  );

  return {
    findAll() {
      return findAllStmt.all();
    },

    findById(numericId) {
      return findByIdStmt.get(numericId) ?? null;
    },

    insert({ rideId, customerName, seats, totalPrice }) {
      const result = insertStmt.run(rideId, customerName, seats, totalPrice);
      return Number(result.lastInsertRowid);
    },

    markCancelled(numericId) {
      const result = markCancelledStmt.run(numericId);
      return Number(result.changes);
    },
  };
}

