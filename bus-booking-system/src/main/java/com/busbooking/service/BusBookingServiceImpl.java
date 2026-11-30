package com.busbooking.service;

import com.busbooking.dto.BookingSummaryDTO;
import com.busbooking.dto.BusBookingDTO;
import com.busbooking.exception.BadRequestException;
import com.busbooking.exception.DuplicateSeatException;
import com.busbooking.exception.ResourceNotFoundException;
import com.busbooking.model.BusBooking;
import com.busbooking.repository.BusRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
public class BusBookingServiceImpl implements BusBookingService {

    public static final int MIN_SEAT = 1;
    public static final int MAX_SEAT = 50;

    private static final Comparator<BusBooking> DISPLAY_ORDER =
            Comparator.comparing(BusBooking::getTravelDate)
                    .thenComparing(BusBooking::getBusNumber)
                    .thenComparing(BusBooking::getSeatNumber);

    private final BusRepository repository;

    public BusBookingServiceImpl(BusRepository repository) {
        this.repository = repository;
    }

    // ------------------------------------------------------------------ CRUD

    @Override
    @Transactional
    public BusBookingDTO addTicket(BusBookingDTO dto) {
        prepareAndValidate(dto, null);
        BusBooking entity = new BusBooking();
        copyToEntity(dto, entity);
        return toDto(saveSafely(entity));
    }

    @Override
    public List<BusBookingDTO> getAllTickets() {
        return toDtoList(repository.findAll());
    }

    @Override
    public BusBookingDTO getTicketById(Integer id) {
        return toDto(findOrThrow(id));
    }

    @Override
    @Transactional
    public BusBookingDTO updateTicket(Integer id, BusBookingDTO dto) {
        BusBooking entity = findOrThrow(id);
        prepareAndValidate(dto, id);
        copyToEntity(dto, entity);
        return toDto(saveSafely(entity));
    }

    @Override
    @Transactional
    public void cancelTicket(Integer id) {
        repository.delete(findOrThrow(id));
    }

    // ---------------------------------------------------------------- Reports

    @Override
    public List<BusBookingDTO> searchByRoute(String source, String destination) {
        String s = clean(source);
        String d = clean(destination);
        if (s == null || s.isEmpty() || d == null || d.isEmpty()) {
            throw new BadRequestException("Both source and dest are required for the route report.");
        }
        return toDtoList(repository.findBySourceIgnoreCaseAndDestinationIgnoreCase(s, d));
    }

    @Override
    public List<BusBookingDTO> searchByDate(LocalDate travelDate) {
        if (travelDate == null) {
            throw new BadRequestException("travelDate is required for the date report.");
        }
        return toDtoList(repository.findByTravelDate(travelDate));
    }

    @Override
    public List<BusBookingDTO> searchByPassenger(String passengerName) {
        String name = clean(passengerName);
        if (name == null || name.isEmpty()) {
            throw new BadRequestException("passengerName is required for the passenger report.");
        }
        return toDtoList(repository.findByPassengerNameIgnoreCase(name));
    }

    @Override
    public List<Integer> getBookedSeats(String busNumber, LocalDate travelDate, Integer excludeBookingId) {
        String bus = normaliseBus(busNumber);
        if (bus == null || bus.isEmpty() || travelDate == null) {
            throw new BadRequestException("busNumber and travelDate are required.");
        }
        return repository.findByBusNumberAndTravelDate(bus, travelDate).stream()
                .filter(b -> excludeBookingId == null || !b.getBookingId().equals(excludeBookingId))
                .map(BusBooking::getSeatNumber)
                .sorted()
                .collect(Collectors.toList());
    }

    @Override
    public BookingSummaryDTO getSummary() {
        List<BusBooking> all = repository.findAll();
        BigDecimal revenue = all.stream()
                .map(BusBooking::getTicketFare)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        long buses = all.stream().map(BusBooking::getBusNumber).distinct().count();
        long routes = all.stream()
                .map(b -> (b.getSource() + "|" + b.getDestination()).toLowerCase(Locale.ROOT))
                .distinct()
                .count();
        return new BookingSummaryDTO(all.size(), revenue, buses, routes);
    }

    // ------------------------------------------------------- Business rules

    /** Normalises text fields, then enforces every business rule from the specification. */
    private void prepareAndValidate(BusBookingDTO dto, Integer excludeBookingId) {
        if (dto == null) {
            throw new BadRequestException("Request body is required.");
        }
        dto.setPassengerName(clean(dto.getPassengerName()));
        dto.setBusNumber(normaliseBus(dto.getBusNumber()));
        dto.setSource(clean(dto.getSource()));
        dto.setDestination(clean(dto.getDestination()));

        if (isBlank(dto.getPassengerName()) || isBlank(dto.getBusNumber())
                || isBlank(dto.getSource()) || isBlank(dto.getDestination())) {
            throw new BadRequestException("Passenger name, bus number, source and destination are required.");
        }

        // Rule 1: source and destination must differ
        if (dto.getSource().equalsIgnoreCase(dto.getDestination())) {
            throw new BadRequestException("Source and destination must be different.");
        }

        // Rule 2: seat number must be within 1-50
        Integer seat = dto.getSeatNumber();
        if (seat == null || seat < MIN_SEAT || seat > MAX_SEAT) {
            throw new BadRequestException("Seat number must be between " + MIN_SEAT + " and " + MAX_SEAT + ".");
        }

        // Rule 3: travel date must be today or in the future
        if (dto.getTravelDate() == null) {
            throw new BadRequestException("Travel date is required.");
        }
        if (dto.getTravelDate().isBefore(LocalDate.now())) {
            throw new BadRequestException("Travel date cannot be in the past. Choose today or a later date.");
        }

        if (dto.getTicketFare() == null || dto.getTicketFare().compareTo(BigDecimal.ZERO) <= 0) {
            throw new BadRequestException("Ticket fare must be greater than 0.");
        }

        // Rule 4: one passenger per seat, per bus, per departure date
        repository.findByBusNumberAndTravelDateAndSeatNumber(dto.getBusNumber(), dto.getTravelDate(), seat)
                .filter(existing -> excludeBookingId == null || !existing.getBookingId().equals(excludeBookingId))
                .ifPresent(existing -> {
                    throw new DuplicateSeatException(String.format(
                            "Seat %d on bus %s is already booked for %s.",
                            seat, dto.getBusNumber(), dto.getTravelDate()));
                });
    }

    private BusBooking saveSafely(BusBooking entity) {
        try {
            return repository.saveAndFlush(entity);
        } catch (DataIntegrityViolationException ex) {
            // Two people grabbing the same seat at the same moment: the DB unique key is the last line of defence.
            throw new DuplicateSeatException(String.format(
                    "Seat %d on bus %s is already booked for %s.",
                    entity.getSeatNumber(), entity.getBusNumber(), entity.getTravelDate()));
        }
    }

    // ---------------------------------------------------------------- Helpers

    private BusBooking findOrThrow(Integer id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Booking with ID " + id + " was not found."));
    }

    private static boolean isBlank(String s) {
        return s == null || s.isEmpty();
    }

    private static String clean(String s) {
        return s == null ? null : s.trim().replaceAll("\\s+", " ");
    }

    private static String normaliseBus(String s) {
        String c = clean(s);
        return c == null ? null : c.toUpperCase(Locale.ROOT);
    }

    private void copyToEntity(BusBookingDTO dto, BusBooking entity) {
        entity.setPassengerName(dto.getPassengerName());
        entity.setBusNumber(dto.getBusNumber());
        entity.setSource(dto.getSource());
        entity.setDestination(dto.getDestination());
        entity.setTravelDate(dto.getTravelDate());
        entity.setSeatNumber(dto.getSeatNumber());
        entity.setTicketFare(dto.getTicketFare());
    }

    private BusBookingDTO toDto(BusBooking e) {
        BusBookingDTO dto = new BusBookingDTO();
        dto.setBookingId(e.getBookingId());
        dto.setPassengerName(e.getPassengerName());
        dto.setBusNumber(e.getBusNumber());
        dto.setSource(e.getSource());
        dto.setDestination(e.getDestination());
        dto.setTravelDate(e.getTravelDate());
        dto.setSeatNumber(e.getSeatNumber());
        dto.setTicketFare(e.getTicketFare());
        return dto;
    }

    private List<BusBookingDTO> toDtoList(List<BusBooking> list) {
        return list.stream().sorted(DISPLAY_ORDER).map(this::toDto).collect(Collectors.toList());
    }
}
