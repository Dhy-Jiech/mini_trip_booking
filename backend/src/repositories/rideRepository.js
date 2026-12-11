export function createRideRepository(db) {
  const findAllStmt = db.prepare(
    'SELECT id, route, seats_left, price_per_seat FROM rides ORDER BY id ASC'
  );
  const findByIdStmt = db.prepare(
    'SELECT id, route, seats_left, price_per_seat FROM rides WHERE id = ?'
  );
  const decrementSeatsStmt = db.prepare(
    'UPDATE rides SET seats_left = seats_left - ? WHERE id = ? AND seats_left >= ?'
  );
  const incrementSeatsStmt = db.prepare(
    'UPDATE rides SET seats_left = seats_left + ? WHERE id = ?'
  );

  return {
    findAll() {
      return findAllStmt.all();
    },

    findById(id) {
      return findByIdStmt.get(id) ?? null;
    },

    decrementSeatsIfAvailable(id, seats) {
      const result = decrementSeatsStmt.run(seats, id, seats);
      return Number(result.changes);
    },

    incrementSeats(id, seats) {
      const result = incrementSeatsStmt.run(seats, id);
      return Number(result.changes);
    },
  };
}

