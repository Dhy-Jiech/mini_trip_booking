export function createIdempotencyRepository(db) {
  const findByKeyStmt = db.prepare(
    'SELECT key, request_hash, status_code, response_body FROM idempotency_keys WHERE key = ?'
  );
  const saveStmt = db.prepare(
    `INSERT INTO idempotency_keys (key, request_hash, status_code, response_body)
     VALUES (?, ?, ?, ?)`
  );

  return {
    findByKey(key) {
      return findByKeyStmt.get(key) ?? null;
    },

    save({ key, requestHash, statusCode, responseBody }) {
      saveStmt.run(key, requestHash, statusCode, responseBody);
    },
  };
}

