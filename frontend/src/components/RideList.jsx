export function formatCurrency(amount) {
  return `${Number(amount).toLocaleString('vi-VN')} ₫`;
}

export default function RideList({
  rides,
  selectedRideId,
  filterValue,
  loading,
  filtering,
  onFilterChange,
  onSelectRide,
}) {
  const trimmedFilter = filterValue.trim();

  return (
    <section className="card">
      <div className="card-header">
        <div>
          <h2>Danh sách chuyến xe</h2>
          <p className="subtitle">Chọn chuyến để điền nhanh vào biểu mẫu đặt ghế</p>
        </div>
        <div className="filter-form">
          <input
            type="text"
            className="input"
            placeholder="Lọc theo điểm đến (vd: Hải Phòng)..."
            value={filterValue}
            onChange={(e) => onFilterChange(e.target.value)}
            aria-label="Lọc theo điểm đến"
          />
          {filterValue.length > 0 && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => onFilterChange('')}
            >
              Xóa lọc
            </button>
          )}
        </div>
      </div>

      {(trimmedFilter || filtering) && (
        <p className="filter-status">
          {filtering ? (
            'Đang lọc chuyến...'
          ) : (
            <>
              Đang lọc theo điểm đến: <strong>{trimmedFilter}</strong> ({rides.length} chuyến)
            </>
          )}
        </p>
      )}

      {loading ? (
        <p className="empty-state">Đang tải danh sách chuyến...</p>
      ) : rides.length === 0 ? (
        <p className="empty-state">Không tìm thấy chuyến nào phù hợp.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Mã</th>
                <th>Tuyến đường</th>
                <th>Ghế trống</th>
                <th>Giá / ghế</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {rides.map((ride) => {
                const isSelected = ride.id === selectedRideId;
                const isSoldOut = ride.seatsLeft === 0;
                return (
                  <tr key={ride.id} className={isSelected ? 'row-selected' : ''}>
                    <td className="mono">{ride.id}</td>
                    <td>{ride.route}</td>
                    <td>
                      <span className={`badge ${isSoldOut ? 'badge-danger' : 'badge-success'}`}>
                        {ride.seatsLeft} ghế
                      </span>
                    </td>
                    <td className="price">{formatCurrency(ride.pricePerSeat)}</td>
                    <td>
                      <button
                        type="button"
                        className={`btn btn-sm ${isSelected ? 'btn-primary' : 'btn-outline'}`}
                        onClick={() => onSelectRide(ride.id)}
                      >
                        {isSelected ? 'Đang chọn' : 'Chọn đặt'}
                      </button>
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

