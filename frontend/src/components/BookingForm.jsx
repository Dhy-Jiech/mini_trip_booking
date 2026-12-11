import { useEffect, useRef, useState } from 'react';
import { createBooking } from '../api.js';
import { formatCurrency } from './RideList.jsx';

function generateIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `booking-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export default function BookingForm({ rides, selectedRideId, onSelectRide, onSuccess }) {
  const [customerName, setCustomerName] = useState('');
  const [seatsInput, setSeatsInput] = useState('1');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);
  const idempotencyKeyRef = useRef(generateIdempotencyKey());

  useEffect(() => {
    idempotencyKeyRef.current = generateIdempotencyKey();
  }, [selectedRideId, customerName, seatsInput]);

  const selectedRide = rides.find((r) => r.id === selectedRideId);
  const parsedSeats = seatsInput.trim() === '' ? Number.NaN : Number(seatsInput);
  const estimatedTotal =
    selectedRide && Number.isInteger(parsedSeats) && parsedSeats >= 1 && parsedSeats <= 4
      ? selectedRide.pricePerSeat * parsedSeats
      : null;

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const booking = await createBooking(
        {
          rideId: selectedRideId,
          customerName,
          seats: parsedSeats,
        },
        idempotencyKeyRef.current
      );

      setSuccessMessage(
        `Đặt ghế thành công! Mã đơn ${booking.id} (${booking.seats} ghế — ${formatCurrency(booking.totalPrice)})`
      );
      setCustomerName('');
      setSeatsInput('1');
      idempotencyKeyRef.current = generateIdempotencyKey();
      await onSuccess();
    } catch (err) {
      setError({
        status: err.status,
        message: err.message,
      });
      idempotencyKeyRef.current = generateIdempotencyKey();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="card">
      <div className="card-header">
        <div>
          <h2>Đặt ghế</h2>
          <p className="subtitle">Mỗi đơn đặt từ 1 đến 4 ghế</p>
        </div>
      </div>

      <form className="booking-form" onSubmit={handleSubmit} noValidate>
        <div className="form-group">
          <label htmlFor="rideId">Chuyến xe</label>
          <select
            id="rideId"
            className="input"
            value={selectedRideId}
            onChange={(e) => onSelectRide(e.target.value)}
          >
            {rides.map((ride) => (
              <option key={ride.id} value={ride.id}>
                {ride.id} — {ride.route} (còn {ride.seatsLeft} ghế · {formatCurrency(ride.pricePerSeat)})
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="customerName">Tên khách hàng</label>
          <input
            id="customerName"
            type="text"
            className="input"
            placeholder="Ví dụ: Nguyễn Văn A"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
          />
        </div>

        <div className="form-group">
          <label htmlFor="seats">Số ghế (1–4)</label>
          <input
            id="seats"
            type="number"
            step="any"
            className="input"
            value={seatsInput}
            onChange={(e) => setSeatsInput(e.target.value)}
          />
        </div>

        {estimatedTotal !== null && (
          <div className="estimate-box">
            <span>Tạm tính:</span>
            <strong>{formatCurrency(estimatedTotal)}</strong>
          </div>
        )}

        {error && (
          <div className="alert alert-error" role="alert">
            {error.status ? <strong>Lỗi {error.status}: </strong> : null}
            {error.message}
          </div>
        )}

        {successMessage && (
          <div className="alert alert-success" role="status">
            {successMessage}
          </div>
        )}

        <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
          {submitting ? 'Đang đặt ghế...' : 'Xác nhận đặt ghế'}
        </button>
      </form>
    </section>
  );
}

