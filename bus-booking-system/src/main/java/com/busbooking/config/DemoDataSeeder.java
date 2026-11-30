package com.busbooking.config;

import com.busbooking.model.BusBooking;
import com.busbooking.repository.BusRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Inserts a few real rows into the database on first start (only when the table is empty),
 * so the page is not blank on day one. Disable with app.seed.enabled=false.
 */
@Component
@ConditionalOnProperty(name = "app.seed.enabled", havingValue = "true")
public class DemoDataSeeder implements CommandLineRunner {

    private final BusRepository repository;

    public DemoDataSeeder(BusRepository repository) {
        this.repository = repository;
    }

    @Override
    public void run(String... args) {
        if (repository.count() > 0) {
            return;
        }
        LocalDate today = LocalDate.now();
        add("Ananya Shetty", "KA-19-F-1234", "Mangaluru", "Bengaluru", today.plusDays(1), 7, "850.00");
        add("Rohan Pai", "KA-19-F-1234", "Mangaluru", "Bengaluru", today.plusDays(1), 8, "850.00");
        add("Meera Nayak", "KA-19-F-1234", "Mangaluru", "Bengaluru", today.plusDays(1), 21, "850.00");
        add("Imran Khan", "KA-20-A-4821", "Udupi", "Mysuru", today.plusDays(2), 12, "640.50");
        add("Divya Rao", "KA-20-A-4821", "Udupi", "Mysuru", today.plusDays(2), 13, "640.50");
        add("Suresh Kamath", "KA-25-B-7710", "Bantwal", "Hubballi", today.plusDays(3), 34, "1120.00");
        add("Ananya Shetty", "KA-01-C-9002", "Bengaluru", "Mangaluru", today.plusDays(6), 3, "890.00");
        add("Farhan Ali", "KA-01-C-9002", "Bengaluru", "Mangaluru", today.plusDays(6), 4, "890.00");
    }

    private void add(String name, String bus, String from, String to, LocalDate date, int seat, String fare) {
        BusBooking b = new BusBooking();
        b.setPassengerName(name);
        b.setBusNumber(bus);
        b.setSource(from);
        b.setDestination(to);
        b.setTravelDate(date);
        b.setSeatNumber(seat);
        b.setTicketFare(new BigDecimal(fare));
        repository.save(b);
    }
}
