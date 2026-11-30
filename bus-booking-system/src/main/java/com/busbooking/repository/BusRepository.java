package com.busbooking.repository;

import com.busbooking.model.BusBooking;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
public interface BusRepository extends JpaRepository<BusBooking, Integer> {

    // ---- Custom query signatures required by the specification ----
    List<BusBooking> findBySourceIgnoreCaseAndDestinationIgnoreCase(String source, String destination);

    List<BusBooking> findByTravelDate(LocalDate travelDate);

    List<BusBooking> findByPassengerNameIgnoreCase(String passengerName);

    // ---- Helpers for duplicate-seat checks and the seat map ----
    List<BusBooking> findByBusNumberAndTravelDate(String busNumber, LocalDate travelDate);

    Optional<BusBooking> findByBusNumberAndTravelDateAndSeatNumber(String busNumber, LocalDate travelDate, Integer seatNumber);
}
