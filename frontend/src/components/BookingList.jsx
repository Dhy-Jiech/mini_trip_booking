import { useState } from 'react';
import { cancelBooking } from '../api.js';
import { formatCurrency } from './RideList.jsx';

export default function BookingList({ bookings, loading, onCancelled }) {
  const [cancellingId, setCancellingId] = useState(null);
  const [error, setError] = useState(null);

  async function handleCancel(bookingId) {
    if (cancellingId) return;

    setCancellingId(bookingId);
    setError(null);

    try {
      await cancelBooking(bookingId);
      await onCancelled();
    } catch (err) {
      setError({
        status: err.status,
        message: err.message,
      });
    } finally {
      setCancellingId(null);
    }
  }

  return (
    <section className="card">
      <div className="card-header">
        <div>
          <h2>Danh sách đơn đặt</h2>
          <p className="subtitle">Hiển thị toàn bộ đơn đang hiệu lực (BOOKED) và đã hủy (CANCELLED)</p>
        </div>
        <span className="count-pill">{bookings.length} đơn</span>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error.status ? <strong>Lỗi {error.status}: </strong> : null}
          {error.message}
        </div>
      )}

      {loading ? (
        <p className="empty-state">Đang tải danh sách đơn...</p>
      ) : bookings.length === 0 ? (
        <p className="empty-state">Chưa có đơn đặt ghế nào.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Mã đơn</th>
                <th>Chuyến</th>
                <th>Khách hàng</th>
                <th>Số ghế</th>
                <th>Tổng tiền</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {bookings.map((booking) => {
                const isBooked = booking.status === 'BOOKED';
                const isCancelling = cancellingId === booking.id;
                return (
                  <tr key={booking.id} className={!isBooked ? 'row-cancelled' : ''}>
                    <td className="mono">{booking.id}</td>
                    <td className="mono">{booking.rideId}</td>
                    <td>{booking.customerName}</td>
                    <td>{booking.seats}</td>
                    <td className="price">{formatCurrency(booking.totalPrice)}</td>
                    <td>
                      <span className={`badge ${isBooked ? 'badge-info' : 'badge-muted'}`}>
                        {booking.status}
                      </span>
                    </td>
                    <td>
                      {isBooked ? (
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          disabled={isCancelling}
                          onClick={() => handleCancel(booking.id)}
                        >
                          {isCancelling ? 'Đang hủy...' : 'Hủy'}
                        </button>
                      ) : (
                        <span className="muted-text">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

