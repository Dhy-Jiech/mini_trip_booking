import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchBookings, fetchRides } from './api.js';
import RideList from './components/RideList.jsx';
import BookingForm from './components/BookingForm.jsx';
import BookingList from './components/BookingList.jsx';

const FILTER_DEBOUNCE_MS = 250;

export default function App() {
  const [rides, setRides] = useState([]);
  const [allRides, setAllRides] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [destinationFilter, setDestinationFilter] = useState('');
  const [selectedRideId, setSelectedRideId] = useState('R01');
  const [loading, setLoading] = useState(true);
  const [filtering, setFiltering] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const hasInitializedRef = useRef(false);

  const refreshData = useCallback(async (filterValue) => {
    setLoadError(null);
    try {
      const [filteredRides, fullRides, bookingList] = await Promise.all([
        fetchRides(filterValue),
        filterValue.trim() ? fetchRides('') : Promise.resolve(null),
        fetchBookings(),
      ]);

      const completeRides = fullRides ?? filteredRides;
      setRides(filteredRides);
      setAllRides(completeRides);
      setBookings(bookingList);

      setSelectedRideId((current) => {
        if (completeRides.some((r) => r.id === current)) {
          return current;
        }
        return completeRides[0]?.id ?? '';
      });
    } catch (err) {
      setLoadError(err.message || 'Không thể kết nối tới máy chủ API');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshData('');
  }, [refreshData]);

  useEffect(() => {
    if (!hasInitializedRef.current) {
      hasInitializedRef.current = true;
      return;
    }

    const controller = new AbortController();
    const delay = destinationFilter.trim() === '' ? 0 : FILTER_DEBOUNCE_MS;

    const timerId = setTimeout(async () => {
      setFiltering(true);
      setLoadError(null);
      try {
        const filteredRides = await fetchRides(destinationFilter, {
          signal: controller.signal,
        });
        setRides(filteredRides);
      } catch (err) {
        if (err.name !== 'AbortError') {
          setLoadError(err.message || 'Không thể lọc danh sách chuyến');
        }
      } finally {
        if (!controller.signal.aborted) {
          setFiltering(false);
        }
      }
    }, delay);

    return () => {
      clearTimeout(timerId);
      controller.abort();
    };
  }, [destinationFilter]);

  async function handleMutationSuccess() {
    await refreshData(destinationFilter);
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <h1>Mini Trip Booking</h1>
        </div>
      </header>

      {loadError && (
        <div className="alert alert-error" role="alert">
          <strong>Lỗi kết nối:</strong> {loadError}
        </div>
      )}

      <main className="layout-grid">
        <div className="main-column">
          <RideList
            rides={rides}
            selectedRideId={selectedRideId}
            filterValue={destinationFilter}
            loading={loading}
            filtering={filtering}
            onFilterChange={setDestinationFilter}
            onSelectRide={setSelectedRideId}
          />
          <BookingList
            bookings={bookings}
            loading={loading}
            onCancelled={handleMutationSuccess}
          />
        </div>

        <aside className="side-column">
          <BookingForm
            rides={allRides}
            selectedRideId={selectedRideId}
            onSelectRide={setSelectedRideId}
            onSuccess={handleMutationSuccess}
          />
        </aside>
      </main>
    </div>
  );
}

