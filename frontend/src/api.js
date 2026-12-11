const API_BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, options);
  const contentType = response.headers.get('content-type') ?? '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : null;

  if (!response.ok) {
    const message = data?.error || `Yêu cầu thất bại (HTTP ${response.status})`;
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  return data;
}

export function fetchRides(to = '', options = {}) {
  const query =
    typeof to === 'string' && to.trim().length > 0
      ? `?to=${encodeURIComponent(to)}`
      : '';
  return request(`/rides${query}`, { signal: options.signal });
}

export function fetchBookings() {
  return request('/bookings');
}

export function createBooking(payload, idempotencyKey) {
  const headers = { 'Content-Type': 'application/json' };
  if (idempotencyKey) {
    headers['Idempotency-Key'] = idempotencyKey;
  }

  return request('/bookings', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
}

export function cancelBooking(bookingId) {
  return request(`/bookings/${encodeURIComponent(bookingId)}/cancel`, {
    method: 'PATCH',
  });
}

