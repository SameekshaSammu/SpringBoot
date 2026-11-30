package com.busbooking.service;

import com.busbooking.dto.BookingSummaryDTO;
import com.busbooking.dto.BusBookingDTO;

import java.time.LocalDate;
import java.util.List;

public interface BusBookingService {

    BusBookingDTO addTicket(BusBookingDTO dto);

    List<BusBookingDTO> getAllTickets();

    BusBookingDTO getTicketById(Integer id);

    BusBookingDTO updateTicket(Integer id, BusBookingDTO dto);

    void cancelTicket(Integer id);

    List<BusBookingDTO> searchByRoute(String source, String destination);

    List<BusBookingDTO> searchByDate(LocalDate travelDate);

    List<BusBookingDTO> searchByPassenger(String passengerName);

    /** Seat numbers already sold on a bus for a date (optionally ignoring one booking being edited). */
    List<Integer> getBookedSeats(String busNumber, LocalDate travelDate, Integer excludeBookingId);

    BookingSummaryDTO getSummary();
}
