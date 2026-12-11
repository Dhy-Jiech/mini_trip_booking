function mapRide(row) {
  return {
    id: row.id,
    route: row.route,
    seatsLeft: row.seats_left,
    pricePerSeat: row.price_per_seat,
  };
}

function extractDestination(route) {
  const parts = route.split(/[–-]/);
  return parts[parts.length - 1].trim().toLowerCase();
}

export function createRideService({ rideRepository }) {
  return {
    listRides(to) {
      const rows = rideRepository.findAll();

      if (typeof to !== 'string' || to.trim().length === 0) {
        return rows.map(mapRide);
      }

      const normalizedTo = to.trim().toLowerCase();
      return rows
        .filter((row) => extractDestination(row.route).includes(normalizedTo))
        .map(mapRide);
    },
  };
}

